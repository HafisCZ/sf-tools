use std::ptr::{null, null_mut};
use std::sync::atomic::{AtomicU32, AtomicUsize, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use windows_sys::Win32::Foundation::{HWND, LPARAM, LRESULT, POINT, RECT, SIZE, WPARAM};
use windows_sys::Win32::Graphics::Gdi::{
    ClientToScreen, CreateCompatibleDC, CreateDIBSection, DeleteDC, DeleteObject, GetDC, ReleaseDC,
    SelectObject, AC_SRC_ALPHA, AC_SRC_OVER, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, BLENDFUNCTION,
    DIB_RGB_COLORS,
};
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::System::Threading::GetCurrentProcessId;
use windows_sys::Win32::UI::HiDpi::GetDpiForWindow;
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{ReleaseCapture, SetCapture, VK_ESCAPE};
use windows_sys::Win32::UI::Shell::ShellExecuteW;
use windows_sys::Win32::UI::WindowsAndMessaging::{
    AppendMenuW, CallWindowProcW, CheckMenuRadioItem, CreatePopupMenu, CreateWindowExW,
    DefWindowProcW, DestroyMenu, EnumWindows, GetClassNameW, GetClientRect, GetCursorPos,
    GetWindowLongPtrW, GetWindowRect, GetWindowTextW, GetWindowThreadProcessId, IsIconic,
    IsWindowVisible, LoadCursorW, PostMessageW, RegisterClassW, RegisterWindowMessageW,
    SetForegroundWindow, SetWindowLongPtrW, SetWindowPos, ShowWindow, TrackPopupMenu,
    UpdateLayeredWindow, GWLP_WNDPROC, IDC_HAND, MA_NOACTIVATE, MF_BYCOMMAND, MF_CHECKED,
    MF_SEPARATOR, MF_STRING, SWP_NOACTIVATE, SWP_NOSIZE, SWP_NOZORDER, SW_HIDE, SW_RESTORE,
    SW_SHOWNOACTIVATE, SW_SHOWNORMAL, TPM_RETURNCMD, TPM_RIGHTBUTTON, ULW_ALPHA, WM_APP,
    WM_CAPTURECHANGED, WM_KEYDOWN, WM_LBUTTONDOWN, WM_LBUTTONUP, WM_MBUTTONDOWN, WM_MOUSEACTIVATE,
    WM_MOUSEMOVE, WM_RBUTTONDOWN, WM_RBUTTONUP, WM_WINDOWPOSCHANGED, WM_XBUTTONDOWN, WNDCLASSW,
    WNDPROC, WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_POPUP,
};

use crate::settings::{self, Place, Site};
use crate::tools::{self, Tool};
use crate::{dial, hook, server};

struct Drag {
    x: i32,
    y: i32,
    top: i32,
    left: i32,
}

struct State {
    game: usize,
    scale: f32,
    width: i32,
    height: i32,
    pixels: Vec<u8>,
    drag: Option<Drag>,
    is_dragging: bool,
}

static STATE: Mutex<Option<State>> = Mutex::new(None);

pub(crate) fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain(std::iter::once(0)).collect()
}

unsafe extern "system" fn check_game_window(window: HWND, found: LPARAM) -> i32 {
    let mut process = 0;
    let mut class = [0u16; 64];

    GetWindowThreadProcessId(window, &mut process);

    let length = GetClassNameW(window, class.as_mut_ptr(), 64) as usize;

    if process == GetCurrentProcessId()
        && IsWindowVisible(window) != 0
        && String::from_utf16_lossy(&class[..length]) == "UnityWndClass"
    {
        *(found as *mut usize) = window as usize;

        return 0;
    }

    1
}

unsafe fn find_game_window() -> usize {
    let mut found = 0usize;

    while found == 0 {
        std::thread::sleep(Duration::from_millis(250));

        EnumWindows(Some(check_game_window), &mut found as *mut usize as LPARAM);
    }

    found
}

struct BrowserSearch {
    title: String,
    found: usize,
}

unsafe extern "system" fn check_browser_window(window: HWND, search: LPARAM) -> i32 {
    let search = &mut *(search as *mut BrowserSearch);

    let mut title = [0u16; 512];
    let length = GetWindowTextW(window, title.as_mut_ptr(), 512) as usize;

    if IsWindowVisible(window) != 0
        && String::from_utf16_lossy(&title[..length]).contains(&search.title)
    {
        search.found = window as usize;

        return 0;
    }

    1
}

pub(crate) unsafe fn open_tool(name: &str, path: &str) {
    let current = settings::read();

    if !current.enabled {
        return;
    }

    let Some(origin) = settings::get_origin(&current) else {
        return;
    };

    if server::has_clients() {
        // Tool pages are titled like this, the browser shows the title of the visible tab
        let mut search = BrowserSearch {
            title: format!("SFTools - {name}"),
            found: 0,
        };

        EnumWindows(
            Some(check_browser_window),
            &mut search as *mut BrowserSearch as LPARAM,
        );

        if search.found != 0 {
            if IsIconic(search.found as HWND) != 0 {
                ShowWindow(search.found as HWND, SW_RESTORE);
            }

            SetForegroundWindow(search.found as HWND);

            return;
        }
    }

    // Opened through the desktop shell. A browser started by the game itself counts as the game for Steam
    ShellExecuteW(
        null_mut(),
        wide("open").as_ptr(),
        wide("explorer.exe").as_ptr(),
        wide(&format!("\"{origin}{path}?sync={}\"", server::ADDRESS)).as_ptr(),
        null(),
        SW_SHOWNORMAL,
    );
}

struct ToolList {
    // Site the list is read from
    origin: String,
    // None while reading, after a failed read and for an empty list
    tools: Option<Vec<Tool>>,
    is_reading: bool,
}

static TOOL_LIST: Mutex<Option<ToolList>> = Mutex::new(None);

// Tools kept for the selected site, without them the penguin is gray
fn get_kept_tools() -> Option<Vec<Tool>> {
    let origin = settings::get_origin(&settings::read())?;
    let guard = TOOL_LIST.lock().unwrap();

    guard
        .as_ref()
        .filter(|list| list.origin == origin)?
        .tools
        .clone()
}

// Reads the list away from the game thread, the penguin gets WM_APP when it is done
unsafe fn update_tool_list(window: HWND, is_forced: bool) {
    let current = settings::read();
    if !current.enabled {
        return;
    }

    let Some(origin) = settings::get_origin(&current) else {
        return;
    };

    let mut guard = TOOL_LIST.lock().unwrap();
    let kept = guard.as_ref().filter(|list| list.origin == origin);
    if kept.is_some_and(|list| list.is_reading || (!is_forced && list.tools.is_some())) {
        return;
    }

    *guard = Some(ToolList {
        origin: origin.clone(),
        tools: None,
        is_reading: true,
    });

    drop(guard);

    render(window);

    let window = window as usize;

    std::thread::spawn(move || {
        let tools = tools::read_tools(&origin).filter(|tools| !tools.is_empty());

        // The site may have changed while reading
        if let Some(list) = TOOL_LIST
            .lock()
            .unwrap()
            .as_mut()
            .filter(|list| list.origin == origin)
        {
            list.tools = tools;
            list.is_reading = false;
        }

        unsafe { PostMessageW(window as HWND, WM_APP, 0, 0) };
    });
}

// A gray penguin only reads the list again, a finished read never opens the dial
unsafe fn click(window: HWND) {
    if !settings::read().enabled {
        return;
    }

    match get_kept_tools() {
        Some(tools) => dial::open(tools),
        None => update_tool_list(window, false),
    }
}

const ICON: &[u8] = include_bytes!("../../../res/favicon.png");

// The picture scaled to fit and centred, as premultiplied BGRA rows
fn draw(width: i32, height: i32) -> Vec<u8> {
    let mut reader = png::Decoder::new(ICON).read_info().unwrap();
    let mut source = vec![0u8; reader.output_buffer_size()];

    let info = reader.next_frame(&mut source).unwrap();
    let source_width = info.width as usize;
    let source_height = info.height as usize;

    let side = width.min(height) as usize;
    let left = (width as usize - side) / 2;
    let top = (height as usize - side) / 2;

    let mut pixels = vec![0u8; (width * height * 4) as usize];

    for y in 0..side {
        for x in 0..side {
            let from_x = x * source_width / side;
            let from_y = y * source_height / side;
            let to_x = ((x + 1) * source_width / side).max(from_x + 1);
            let to_y = ((y + 1) * source_height / side).max(from_y + 1);

            let mut sum = [0u32; 4];

            for source_y in from_y..to_y {
                for source_x in from_x..to_x {
                    let index = (source_y * source_width + source_x) * 4;
                    let alpha = source[index + 3] as u32;

                    sum[0] += source[index + 2] as u32 * alpha / 255;
                    sum[1] += source[index + 1] as u32 * alpha / 255;
                    sum[2] += source[index] as u32 * alpha / 255;
                    sum[3] += alpha;
                }
            }

            let count = ((to_x - from_x) * (to_y - from_y)) as u32;
            let index = ((top + y) * width as usize + left + x) * 4;

            for channel in 0..4 {
                pixels[index + channel] = (sum[channel] / count) as u8;
            }
        }
    }

    pixels
}

// Same weights as CSS grayscale(1), the sums stay premultiplied
fn to_gray(pixels: &[u8]) -> Vec<u8> {
    pixels
        .chunks(4)
        .flat_map(|pixel| {
            let value =
                (pixel[2] as f32 * 0.2126 + pixel[1] as f32 * 0.7152 + pixel[0] as f32 * 0.0722)
                    .round() as u8;

            [value, value, value, pixel[3]]
        })
        .collect()
}

// Switched off shows as half transparent, without a tool list as black and white
unsafe fn render(window: HWND) {
    let is_enabled = settings::read().enabled;
    let is_gray = is_enabled && get_kept_tools().is_none();

    let guard = STATE.lock().unwrap();
    let state = guard.as_ref().unwrap();

    let gray;
    let pixels = if is_gray {
        gray = to_gray(&state.pixels);
        &gray
    } else {
        &state.pixels
    };

    let screen = GetDC(null_mut());
    let context = CreateCompatibleDC(screen);

    let mut info: BITMAPINFO = std::mem::zeroed();

    info.bmiHeader.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
    info.bmiHeader.biWidth = state.width;
    info.bmiHeader.biHeight = -state.height;
    info.bmiHeader.biPlanes = 1;
    info.bmiHeader.biBitCount = 32;
    info.bmiHeader.biCompression = BI_RGB;

    let mut bits = null_mut();
    let bitmap = CreateDIBSection(context, &info, DIB_RGB_COLORS, &mut bits, null_mut(), 0);

    std::ptr::copy_nonoverlapping(pixels.as_ptr(), bits as *mut u8, pixels.len());

    let previous = SelectObject(context, bitmap);

    let size = SIZE {
        cx: state.width,
        cy: state.height,
    };

    let start = POINT { x: 0, y: 0 };

    let blend = BLENDFUNCTION {
        BlendOp: AC_SRC_OVER as u8,
        BlendFlags: 0,
        SourceConstantAlpha: if is_enabled { 255 } else { 128 },
        AlphaFormat: AC_SRC_ALPHA as u8,
    };

    UpdateLayeredWindow(
        window,
        screen,
        null(),
        &size,
        context,
        &start,
        0,
        &blend,
        ULW_ALPHA,
    );

    SelectObject(context, previous);
    DeleteObject(bitmap);
    DeleteDC(context);
    ReleaseDC(null_mut(), screen);
}

const PENGUIN_WIDTH: i32 = 36;
const PENGUIN_HEIGHT: i32 = 40;
const PENGUIN_EDGE: i32 = 16;

// Where the game picture starts on the screen and how big it is
unsafe fn get_game_area(game: usize) -> (POINT, RECT) {
    let mut area: RECT = std::mem::zeroed();

    let mut start = POINT { x: 0, y: 0 };

    GetClientRect(game as HWND, &mut area);
    ClientToScreen(game as HWND, &mut start);

    (start, area)
}

// Keeps the penguin on its saved spot inside the game window, top right corner when nothing is saved
unsafe fn update_penguin(window: HWND) {
    let guard = STATE.lock().unwrap();
    let state = guard.as_ref().unwrap();

    let (start, area) = get_game_area(state.game);
    let place = settings::read().place;

    let top = match &place {
        Some(place) => (place.top as f32 * state.scale) as i32,
        None => (PENGUIN_EDGE as f32 * state.scale) as i32,
    };

    let left = match &place {
        Some(place) => (place.left as f32 * state.scale) as i32,
        None => area.right - state.width - (PENGUIN_EDGE as f32 * state.scale) as i32,
    };

    let top = top.min(area.bottom - state.height).max(0);
    let left = left.min(area.right - state.width).max(0);

    SetWindowPos(
        window,
        null_mut(),
        start.x + left,
        start.y + top,
        0,
        0,
        SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
    );
}

pub(crate) struct Spot {
    pub game: usize,
    pub scale: f32,
    // Game picture on the screen
    pub left: i32,
    pub top: i32,
    pub width: i32,
    pub height: i32,
    // Penguin centre in the game picture
    pub x: f32,
    pub y: f32,
}

pub(crate) unsafe fn get_spot() -> Spot {
    let guard = STATE.lock().unwrap();
    let state = guard.as_ref().unwrap();

    let (start, area) = get_game_area(state.game);
    let mut penguin: RECT = std::mem::zeroed();

    GetWindowRect(PENGUIN.load(Ordering::SeqCst) as HWND, &mut penguin);

    Spot {
        game: state.game,
        scale: state.scale,
        left: start.x,
        top: start.y,
        width: area.right,
        height: area.bottom,
        x: (penguin.left + penguin.right) as f32 / 2.0 - start.x as f32,
        y: (penguin.top + penguin.bottom) as f32 / 2.0 - start.y as f32,
    }
}

pub(crate) unsafe fn set_visible(is_visible: bool) {
    ShowWindow(
        PENGUIN.load(Ordering::SeqCst) as HWND,
        if is_visible {
            SW_SHOWNOACTIVATE
        } else {
            SW_HIDE
        },
    );
}

pub(crate) unsafe fn get_cursor() -> POINT {
    let mut cursor = POINT { x: 0, y: 0 };

    GetCursorPos(&mut cursor);

    cursor
}

const MENU_ENABLED: usize = 1;
const MENU_LIVE: usize = 2;
const MENU_BETA: usize = 3;
const MENU_LOCAL: usize = 4;

unsafe fn open_menu(window: HWND) {
    let current = settings::read();
    let game = STATE.lock().unwrap().as_ref().unwrap().game;

    let selected = match current.site {
        Site::Live => MENU_LIVE,
        Site::Beta => MENU_BETA,
        Site::Local => MENU_LOCAL,
    };

    let menu = CreatePopupMenu();

    AppendMenuW(
        menu,
        if current.enabled {
            MF_STRING | MF_CHECKED
        } else {
            MF_STRING
        },
        MENU_ENABLED,
        wide("Enabled").as_ptr(),
    );
    AppendMenuW(menu, MF_SEPARATOR, 0, null());
    AppendMenuW(menu, MF_STRING, MENU_LIVE, wide("Live").as_ptr());
    AppendMenuW(menu, MF_STRING, MENU_BETA, wide("Beta").as_ptr());
    AppendMenuW(menu, MF_STRING, MENU_LOCAL, wide("Local").as_ptr());
    CheckMenuRadioItem(
        menu,
        MENU_LIVE as u32,
        MENU_LOCAL as u32,
        selected as u32,
        MF_BYCOMMAND,
    );

    let cursor = get_cursor();

    // A menu only closes on an outside click when its window is in front
    SetForegroundWindow(window);

    let picked = TrackPopupMenu(
        menu,
        TPM_RETURNCMD | TPM_RIGHTBUTTON,
        cursor.x,
        cursor.y,
        0,
        window,
        null(),
    ) as usize;

    DestroyMenu(menu);
    SetForegroundWindow(game as HWND);

    match picked {
        MENU_ENABLED => {
            settings::update(|settings| settings.enabled = !current.enabled);

            if current.enabled {
                hook::clear();
            }

            render(window);
            update_tool_list(window, false);
        }
        MENU_LIVE | MENU_BETA | MENU_LOCAL => {
            settings::update(|settings| {
                settings.site = match picked {
                    MENU_BETA => Site::Beta,
                    MENU_LOCAL => Site::Local,
                    _ => Site::Live,
                }
            });

            server::refresh();

            render(window);
            update_tool_list(window, false);
        }
        _ => {}
    }
}

unsafe extern "system" fn handle_message(
    window: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    match message {
        // A click on the penguin must not take the keyboard away from the game
        WM_MOUSEACTIVATE => return MA_NOACTIVATE as LRESULT,
        WM_LBUTTONDOWN => {
            let cursor = get_cursor();
            let mut rect: RECT = std::mem::zeroed();

            GetWindowRect(window, &mut rect);

            let mut guard = STATE.lock().unwrap();
            let state = guard.as_mut().unwrap();
            let (start, _) = get_game_area(state.game);

            state.is_dragging = false;
            state.drag = Some(Drag {
                x: cursor.x,
                y: cursor.y,
                top: rect.top - start.y,
                left: rect.left - start.x,
            });

            drop(guard);

            SetCapture(window);
        }
        WM_MOUSEMOVE => {
            let cursor = get_cursor();

            let mut guard = STATE.lock().unwrap();
            let state = guard.as_mut().unwrap();

            if let Some(drag) = &state.drag {
                let x = cursor.x - drag.x;
                let y = cursor.y - drag.y;

                if state.is_dragging || ((x * x + y * y) as f32).sqrt() >= 4.0 {
                    let (_, area) = get_game_area(state.game);

                    let top = (drag.top + y).min(area.bottom - state.height).max(0);
                    let left = (drag.left + x).min(area.right - state.width).max(0);
                    let scale = state.scale;

                    state.is_dragging = true;

                    drop(guard);

                    settings::update(|settings| {
                        settings.place = Some(Place {
                            top: (top as f32 / scale).round() as i32,
                            left: (left as f32 / scale).round() as i32,
                        })
                    });

                    update_penguin(window);
                }
            }
        }
        WM_LBUTTONUP => {
            let mut guard = STATE.lock().unwrap();
            let state = guard.as_mut().unwrap();

            let was_pressed = state.drag.take().is_some();
            let was_dragging = state.is_dragging;

            drop(guard);

            ReleaseCapture();

            if was_pressed && !was_dragging {
                click(window);
            }
        }
        WM_CAPTURECHANGED => {
            STATE.lock().unwrap().as_mut().unwrap().drag = None;
        }
        WM_RBUTTONUP => open_menu(window),
        WM_APP => render(window),
        _ => {}
    }

    DefWindowProcW(window, message, wparam, lparam)
}

pub fn run() {
    unsafe {
        let game = find_game_window();
        let scale = GetDpiForWindow(game as HWND) as f32 / 96.0;
        let width = (PENGUIN_WIDTH as f32 * scale).round() as i32;
        let height = (PENGUIN_HEIGHT as f32 * scale).round() as i32;

        *STATE.lock().unwrap() = Some(State {
            game,
            scale,
            width,
            height,
            pixels: draw(width, height),
            drag: None,
            is_dragging: false,
        });

        CREATE_MESSAGE.store(
            RegisterWindowMessageW(wide("SFToolsPenguinCreate").as_ptr()),
            Ordering::SeqCst,
        );

        // Stored first, the game thread can call the new one right away
        GAME_PROCEDURE.store(
            GetWindowLongPtrW(game as HWND, GWLP_WNDPROC) as usize,
            Ordering::SeqCst,
        );

        SetWindowLongPtrW(
            game as HWND,
            GWLP_WNDPROC,
            handle_game_message as *const () as isize,
        );

        PostMessageW(game as HWND, CREATE_MESSAGE.load(Ordering::SeqCst), 0, 0);
    }
}

static CREATE_MESSAGE: AtomicU32 = AtomicU32::new(0);
static GAME_PROCEDURE: AtomicUsize = AtomicUsize::new(0);
static PENGUIN: AtomicUsize = AtomicUsize::new(0);

// Runs on the thread of the game window, so the penguin follows the window without a delay
unsafe extern "system" fn handle_game_message(
    window: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    let original: WNDPROC = std::mem::transmute(GAME_PROCEDURE.load(Ordering::SeqCst));
    let penguin = PENGUIN.load(Ordering::SeqCst);

    if message == CREATE_MESSAGE.load(Ordering::SeqCst) {
        if penguin == 0 {
            create_penguin();
        }

        return 0;
    }

    // Like a press anywhere on the page, the game still gets it
    if matches!(
        message,
        WM_LBUTTONDOWN | WM_RBUTTONDOWN | WM_MBUTTONDOWN | WM_XBUTTONDOWN
    ) || (message == WM_KEYDOWN && wparam == VK_ESCAPE as WPARAM)
    {
        dial::close();
    }

    let result = CallWindowProcW(original, window, message, wparam, lparam);

    if message == WM_WINDOWPOSCHANGED && penguin != 0 {
        update_penguin(penguin as HWND);

        dial::place();
    }

    result
}

unsafe fn create_penguin() {
    let (game, width, height) = {
        let guard = STATE.lock().unwrap();
        let state = guard.as_ref().unwrap();

        (state.game, state.width, state.height)
    };

    let instance = GetModuleHandleW(null());
    let class_name = wide("SFToolsPenguin");

    let mut class: WNDCLASSW = std::mem::zeroed();

    class.lpfnWndProc = Some(handle_message);
    class.hInstance = instance;
    class.hCursor = LoadCursorW(null_mut(), IDC_HAND);
    class.lpszClassName = class_name.as_ptr();

    RegisterClassW(&class);

    // Owned by the game window, so it stays above the game and hides with it
    let window = CreateWindowExW(
        WS_EX_LAYERED | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE,
        class_name.as_ptr(),
        null(),
        WS_POPUP,
        0,
        0,
        width,
        height,
        game as HWND,
        null_mut(),
        instance,
        null(),
    );

    PENGUIN.store(window as usize, Ordering::SeqCst);

    render(window);
    update_penguin(window);

    ShowWindow(window, SW_SHOWNOACTIVATE);

    update_tool_list(window, true);
}
