use std::ffi::c_void;
use std::ptr::{null, null_mut};
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicUsize, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use windows_sys::Win32::Foundation::{HWND, LPARAM, LRESULT, POINT, RECT, WPARAM};
use windows_sys::Win32::Graphics::Gdi::ScreenToClient;
use windows_sys::Win32::System::SystemServices::MK_LBUTTON;
use windows_sys::Win32::System::Threading::GetCurrentProcessId;
use windows_sys::Win32::UI::HiDpi::GetDpiForWindow;
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetKeyState, VK_F2, VK_LWIN, VK_RWIN};
use windows_sys::Win32::UI::Input::{
    GetRawInputData, HRAWINPUT, RAWINPUT, RAWINPUTHEADER, RID_INPUT, RIM_TYPEKEYBOARD,
    RIM_TYPEMOUSE,
};
use windows_sys::Win32::UI::Shell::ShellExecuteW;
use windows_sys::Win32::UI::WindowsAndMessaging::{
    AppendMenuW, CallWindowProcW, CheckMenuRadioItem, CreatePopupMenu, DefWindowProcW, DestroyMenu,
    EnumWindows, GetClassNameW, GetClientRect, GetCursorPos, GetWindowLongPtrW, GetWindowTextW,
    GetWindowThreadProcessId, IsIconic, IsWindowVisible, KillTimer, PostMessageW,
    RegisterWindowMessageW, SetForegroundWindow, SetTimer, SetWindowLongPtrW, ShowWindow,
    TrackPopupMenu, WindowFromPoint, GWLP_WNDPROC, MF_BYCOMMAND, MF_CHECKED, MF_SEPARATOR,
    MF_STRING, RI_KEY_BREAK, SW_RESTORE, SW_SHOWNORMAL, TPM_RETURNCMD, TPM_RIGHTBUTTON, WM_CHAR,
    WM_INPUT, WM_KEYDOWN, WM_KEYUP, WM_LBUTTONDBLCLK, WM_LBUTTONDOWN, WM_LBUTTONUP, WM_MOUSEFIRST,
    WM_MOUSELAST, WM_MOUSEMOVE, WM_RBUTTONUP, WM_SETCURSOR, WM_WINDOWPOSCHANGED, WNDPROC,
};

use steam_shared::wide;

use crate::paint::{self, Canvas, Point};
use crate::settings::{self, Place, Site};
use crate::unity::{self, Picture, Texture};
use crate::{health, hook, overlay, panel, server, state};

struct Penguin {
    picture: Picture,
    tally_picture: Picture,
    is_visible: bool,
    is_tally_visible: bool,
    _texture: Texture,
    _tally_texture: Texture,
}

struct State {
    game: usize,
    scale: f32,
    width: i32,
    height: i32,
    penguin: Option<Penguin>,
}

static STATE: Mutex<Option<State>> = Mutex::new(None);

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
        && String::from_utf16_lossy(&title[..length]).starts_with(&search.title)
    {
        search.found = window as usize;

        return 0;
    }

    1
}

// The SFTools browser window used last, the index in the browser when there is none
unsafe fn open_site() {
    if server::has_clients() {
        // Windows are listed from the top, and the space leaves out a folder named SFTools
        let mut search = BrowserSearch {
            title: "SFTools ".to_string(),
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

    let origin = settings::get_origin(&settings::read());

    open_address(&format!("{origin}/index.html?sync={}", server::ADDRESS));
}

// Opened through explorer.exe, because Steam counts a browser started by the game as the game
pub(crate) unsafe fn open_address(url: &str) {
    ShellExecuteW(
        null_mut(),
        wide("open").as_ptr(),
        wide("explorer.exe").as_ptr(),
        wide(&format!("\"{url}\"")).as_ptr(),
        null(),
        SW_SHOWNORMAL,
    );
}

unsafe fn click() {
    let current = settings::read();

    if !current.enabled {
        return;
    }

    if panel::is_open() {
        panel::close();
        return;
    }

    if current.overlay && panel::open() {
        return;
    }

    open_site();
}

const ICON: &[u8] = include_bytes!("../../../../res/favicon.png");
const TALLY_ICON: &[u8] = include_bytes!("../../../tally.png");

pub(crate) fn draw(width: i32, height: i32) -> Canvas {
    draw_icon(ICON, width, height)
}

fn draw_icon(icon: &[u8], width: i32, height: i32) -> Canvas {
    let picture = paint::decode_png(icon).unwrap();
    let side = width.min(height);

    let mut canvas = Canvas::new(width as usize, height as usize);

    canvas.picture(
        &picture,
        ((width - side) / 2) as i64,
        ((height - side) / 2) as i64,
        side as usize,
        side as usize,
    );

    canvas
}

unsafe fn render() {
    let is_enabled = settings::read().enabled;

    let guard = STATE.lock().unwrap();

    let Some(penguin) = guard.as_ref().and_then(|state| state.penguin.as_ref()) else {
        return;
    };

    penguin
        .picture
        .set_opacity(if is_enabled { 1.0 } else { 0.5 });
}

const PENGUIN_WIDTH: i32 = 36;
const PENGUIN_HEIGHT: i32 = 40;
const PENGUIN_EDGE: i32 = 16;

const TALLY_SIDE: i32 = 24;
const TALLY_RIGHT: i32 = 8;
const TALLY_BOTTOM: i32 = 6;

unsafe fn get_game_area(game: usize) -> RECT {
    let mut area: RECT = std::mem::zeroed();

    GetClientRect(game as HWND, &mut area);

    area
}

// The top left corner of the penguin in the game window
unsafe fn get_corner(state: &State) -> POINT {
    let area = get_game_area(state.game);
    let place = settings::read().place;

    let top = match &place {
        Some(place) => (place.top as f32 * state.scale) as i32,
        None => (PENGUIN_EDGE as f32 * state.scale) as i32,
    };

    let left = match &place {
        Some(place) => (place.left as f32 * state.scale) as i32,
        None => area.right - state.width - (PENGUIN_EDGE as f32 * state.scale) as i32,
    };

    POINT {
        x: left.min(area.right - state.width).max(0),
        y: top.min(area.bottom - state.height).max(0),
    }
}

unsafe fn place() {
    let guard = STATE.lock().unwrap();
    let state = guard.as_ref().unwrap();

    if let Some(penguin) = &state.penguin {
        let corner = get_corner(state);

        penguin
            .picture
            .set_position(corner.x as f32, corner.y as f32);

        let side = TALLY_SIDE as f32 * state.scale;

        penguin.tally_picture.set_position(
            (corner.x + state.width) as f32 + TALLY_RIGHT as f32 * state.scale - side,
            (corner.y + state.height) as f32 + TALLY_BOTTOM as f32 * state.scale - side,
        );
    }
}

unsafe fn is_on_penguin(point: POINT) -> bool {
    let guard = STATE.lock().unwrap();
    let state = guard.as_ref().unwrap();

    if state.penguin.is_none() {
        return false;
    }

    let corner = get_corner(state);

    point.x >= corner.x
        && point.x < corner.x + state.width
        && point.y >= corner.y
        && point.y < corner.y + state.height
}

pub(crate) struct Spot {
    pub game: usize,
    pub scale: f32,
    pub width: i32,
    pub height: i32,
    pub penguin_right: i32,
    pub penguin_bottom: i32,
}

pub(crate) unsafe fn get_spot() -> Spot {
    let guard = STATE.lock().unwrap();
    let state = guard.as_ref().unwrap();

    let area = get_game_area(state.game);
    let corner = get_corner(state);

    Spot {
        game: state.game,
        scale: state.scale,
        width: area.right,
        height: area.bottom,
        penguin_right: corner.x + state.width,
        penguin_bottom: corner.y + state.height,
    }
}

pub(crate) unsafe fn set_visible(is_visible: bool) {
    let mut guard = STATE.lock().unwrap();

    if let Some(penguin) = guard.as_mut().and_then(|state| state.penguin.as_mut()) {
        penguin.picture.set_visible(is_visible);
        penguin.is_visible = is_visible;
    }

    drop(guard);

    update_tally_picture();
}

unsafe fn update_tally_picture() {
    let mut guard = STATE.lock().unwrap();

    let Some(penguin) = guard.as_mut().and_then(|state| state.penguin.as_mut()) else {
        return;
    };

    let is_visible = penguin.is_visible && state::has_tally();

    if is_visible != penguin.is_tally_visible {
        penguin.tally_picture.set_visible(is_visible);
        penguin.is_tally_visible = is_visible;
    }
}

unsafe fn get_cursor() -> POINT {
    let mut cursor = POINT { x: 0, y: 0 };

    GetCursorPos(&mut cursor);

    cursor
}

const MENU_ENABLED: usize = 1;
const MENU_LIVE: usize = 2;
const MENU_BETA: usize = 3;
const MENU_LOCAL: usize = 4;
const MENU_OVERLAY: usize = 5;
const MENU_SHORTCUT: usize = 6;

unsafe fn open_menu(window: HWND) {
    let current = settings::read();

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
    AppendMenuW(menu, MF_SEPARATOR, 0, null());
    AppendMenuW(
        menu,
        if current.overlay {
            MF_STRING | MF_CHECKED
        } else {
            MF_STRING
        },
        MENU_OVERLAY,
        wide("Open tools in the game").as_ptr(),
    );
    AppendMenuW(
        menu,
        if current.shortcut {
            MF_STRING | MF_CHECKED
        } else {
            MF_STRING
        },
        MENU_SHORTCUT,
        wide("Toggle with F2").as_ptr(),
    );

    let cursor = get_cursor();

    // Without this the menu stays open on an outside click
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

    match picked {
        MENU_ENABLED => {
            settings::update(|settings| settings.enabled = !current.enabled);

            if current.enabled {
                state::clear();
                panel::clear();
            }

            render();
        }
        MENU_LIVE | MENU_BETA | MENU_LOCAL => {
            settings::update(|settings| {
                settings.site = match picked {
                    MENU_BETA => Site::Beta,
                    MENU_LOCAL => Site::Local,
                    _ => Site::Live,
                }
            });

            state::refresh();
            panel::clear();
        }
        MENU_OVERLAY => {
            settings::update(|settings| settings.overlay = !current.overlay);

            if current.overlay {
                panel::clear();
            }
        }
        MENU_SHORTCUT => settings::update(|settings| settings.shortcut = !current.shortcut),
        _ => {}
    }
}

struct Press {
    point: POINT,
    corner: POINT,
    is_dragging: bool,
}

static PRESS: Mutex<Option<Press>> = Mutex::new(None);

unsafe fn start_press(point: POINT) {
    let corner = get_corner(STATE.lock().unwrap().as_ref().unwrap());

    *PRESS.lock().unwrap() = Some(Press {
        point,
        corner,
        is_dragging: false,
    });
}

unsafe fn drag(point: POINT) {
    let mut guard = PRESS.lock().unwrap();

    let Some(press) = guard.as_mut() else {
        return;
    };

    let x = point.x - press.point.x;
    let y = point.y - press.point.y;
    if !press.is_dragging && x * x + y * y < 16 {
        return;
    }

    if !press.is_dragging {
        press.is_dragging = true;

        unity::start_drag_cursor();
    }

    let left = press.corner.x + x;
    let top = press.corner.y + y;

    drop(guard);

    let guard = STATE.lock().unwrap();
    let state = guard.as_ref().unwrap();
    let area = get_game_area(state.game);

    let left = left.min(area.right - state.width).max(0);
    let top = top.min(area.bottom - state.height).max(0);
    let scale = state.scale;

    drop(guard);

    settings::change(|settings| {
        settings.place = Some(Place {
            top: (top as f32 / scale).round() as i32,
            left: (left as f32 / scale).round() as i32,
        })
    });

    place();
}

// True when the penguin was pressed but not dragged
unsafe fn end_press() -> bool {
    let Some(press) = PRESS.lock().unwrap().take() else {
        return false;
    };

    if press.is_dragging {
        unity::end_drag_cursor();
        settings::save();
    }

    !press.is_dragging
}

unsafe fn hover(point: Option<POINT>, is_forced: bool) {
    let is_pressed = PRESS.lock().unwrap().is_some();
    let is_hovered = is_pressed || point.is_some_and(|point| unsafe { is_on_penguin(point) });

    unity::update_cursor(is_hovered, is_forced);
}

static IS_CLICKED: AtomicBool = AtomicBool::new(false);

unsafe extern "system" fn finish_click(window: HWND, _message: u32, timer: usize, _time: u32) {
    KillTimer(window, timer);

    if IS_CLICKED.swap(false, Ordering::SeqCst) {
        click();
    }
}

const CLICK_TIMER: usize = 0x5F7002;

fn get_point(lparam: LPARAM) -> POINT {
    POINT {
        x: (lparam & 0xFFFF) as i16 as i32,
        y: ((lparam >> 16) & 0xFFFF) as i16 as i32,
    }
}

unsafe fn handle_input(window: HWND, message: u32, wparam: WPARAM, lparam: LPARAM) {
    match message {
        WM_LBUTTONDOWN | WM_LBUTTONDBLCLK => {
            let point = get_point(lparam);

            end_press();

            if is_on_penguin(point) {
                start_press(point);
            }
        }
        WM_MOUSEMOVE => {
            let point = get_point(lparam);

            // The button can be let go where the game does not notice it
            if wparam & MK_LBUTTON as WPARAM == 0 {
                end_press();
            } else {
                drag(point);
            }

            hover(Some(point), false);
        }
        WM_LBUTTONUP => {
            // Waits a frame, otherwise a quick tap also clicks the game below the picture
            if end_press() {
                IS_CLICKED.store(true, Ordering::SeqCst);

                SetTimer(window, CLICK_TIMER, 10, Some(finish_click));
            }
        }
        _ => {}
    }
}

unsafe fn is_shortcut(message: u32, wparam: WPARAM) -> bool {
    if message != WM_KEYDOWN || wparam != VK_F2 as WPARAM || overlay::is_open() {
        return false;
    }

    let current = settings::read();
    let has_penguin = STATE.lock().unwrap().as_ref().unwrap().penguin.is_some();
    let has_windows_key = GetKeyState(VK_LWIN as i32) < 0 || GetKeyState(VK_RWIN as i32) < 0;

    current.enabled
        && current.shortcut
        && has_penguin
        && panel::get_modifiers() == 0
        && !has_windows_key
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
            penguin: None,
        });

        START_MESSAGE.store(
            RegisterWindowMessageW(wide("SFToolsStart").as_ptr()),
            Ordering::SeqCst,
        );

        // Stored before the swap, the game thread calls the new procedure right away
        GAME_PROCEDURE.store(
            GetWindowLongPtrW(game as HWND, GWLP_WNDPROC) as usize,
            Ordering::SeqCst,
        );

        SetWindowLongPtrW(
            game as HWND,
            GWLP_WNDPROC,
            handle_game_message as *const () as isize,
        );

        PostMessageW(game as HWND, START_MESSAGE.load(Ordering::SeqCst), 0, 0);
    }
}

unsafe fn create_penguin() -> Option<()> {
    unity::start()?;

    let mut guard = STATE.lock().unwrap();
    let state = guard.as_mut().unwrap();

    let texture = Texture::new(&draw(state.width, state.height))?;

    let tally_side = (TALLY_SIDE as f32 * state.scale).round() as i32;
    let tally_texture = Texture::new(&draw_icon(TALLY_ICON, tally_side, tally_side))?;

    state.penguin = Some(Penguin {
        picture: Picture::new(&texture, Point::default())?,
        tally_picture: Picture::new(&tally_texture, Point::default())?,
        is_visible: true,
        is_tally_visible: true,
        _texture: texture,
        _tally_texture: tally_texture,
    });

    Some(())
}

static WAITED: AtomicU32 = AtomicU32::new(0);

// Goes on waiting after the message, the game could still be downloading
fn wait_for_game() {
    let is_too_long = WAITED.fetch_add(1, Ordering::SeqCst) == 2 * 60 * 10;

    if is_too_long {
        health::fail("The game's interface did not load within 2 minutes");
    }
}

unsafe extern "system" fn update(window: HWND, _message: u32, timer: usize, _time: u32) {
    if hook::has_ended() {
        return;
    }

    let has_penguin = STATE.lock().unwrap().as_ref().unwrap().penguin.is_some();

    if !has_penguin {
        if !hook::has_request() {
            wait_for_game();
            return;
        }

        if !unity::check() {
            health::fail("Some Unity parts are missing, steam.log has their names");
            KillTimer(window, timer);
            return;
        }

        if !unity::has_interface() {
            wait_for_game();
            return;
        }

        if create_penguin().is_none() {
            health::fail("The penguin could not be created, steam.log has the details");
            KillTimer(window, timer);
            return;
        }

        render();
        place();
    }

    update_tally_picture();

    unity::update_scale(get_game_area(window as usize).right);

    if overlay::is_open() || panel::is_large() || IS_ON_PANEL.load(Ordering::SeqCst) {
        return;
    }

    let mut cursor = get_cursor();
    let is_on_game = WindowFromPoint(cursor) == window;

    ScreenToClient(window, &mut cursor);

    // The game sets its own cursor again when the mouse goes from one of its buttons to the penguin
    hover(is_on_game.then_some(cursor), true);
}

const UPDATE_TIMER: usize = 0x5F7003;

static START_MESSAGE: AtomicU32 = AtomicU32::new(0);
static GAME_PROCEDURE: AtomicUsize = AtomicUsize::new(0);
static IS_ON_PANEL: AtomicBool = AtomicBool::new(false);

unsafe fn read_raw_input(lparam: LPARAM) -> Option<RAWINPUT> {
    let mut input: RAWINPUT = std::mem::zeroed();
    let mut size = std::mem::size_of::<RAWINPUT>() as u32;

    let length = GetRawInputData(
        lparam as HRAWINPUT,
        RID_INPUT,
        &mut input as *mut RAWINPUT as *mut c_void,
        &mut size,
        std::mem::size_of::<RAWINPUTHEADER>() as u32,
    );

    (length != u32::MAX).then_some(input)
}

unsafe fn is_raw_input_for_panel(lparam: LPARAM) -> bool {
    if panel::is_large() {
        return true;
    }

    let Some(input) = read_raw_input(lparam) else {
        return false;
    };

    match input.header.dwType {
        RIM_TYPEMOUSE => IS_ON_PANEL.load(Ordering::SeqCst),
        RIM_TYPEKEYBOARD => {
            let is_release = input.data.keyboard.Flags as u32 & RI_KEY_BREAK != 0;

            panel::has_keys() && !is_release
        }
        _ => false,
    }
}

unsafe fn move_mouse_out(original: WNDPROC, window: HWND) {
    CallWindowProcW(original, window, WM_MOUSEMOVE, 0, 0xFFFF_FFFF);
}

unsafe fn give_to_panel(
    original: WNDPROC,
    window: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> bool {
    if (WM_MOUSEFIRST..=WM_MOUSELAST).contains(&message) {
        let is_taken = panel::takes_mouse(window, message, wparam, lparam);
        let was_taken = IS_ON_PANEL.swap(is_taken, Ordering::SeqCst);

        if is_taken && !was_taken {
            move_mouse_out(original, window);
        }

        if is_taken {
            panel::handle_input(window, message, wparam, lparam);
        }

        return is_taken;
    }

    if !matches!(message, WM_KEYDOWN | WM_KEYUP | WM_CHAR) || !panel::has_keys() {
        return false;
    }

    let is_large = panel::is_large();

    panel::handle_input(window, message, wparam, lparam);

    is_large || message != WM_KEYUP
}

unsafe extern "system" fn handle_game_message(
    window: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    let original: WNDPROC = std::mem::transmute(GAME_PROCEDURE.load(Ordering::SeqCst));

    if message == START_MESSAGE.load(Ordering::SeqCst) {
        SetTimer(window, UPDATE_TIMER, 100, Some(update));

        return 0;
    }

    if is_shortcut(message, wparam) {
        // Bit 30 is set while the key is held down
        if lparam & (1 << 30) == 0 {
            click();
        }

        return 0;
    }

    let is_mouse = (WM_MOUSEFIRST..=WM_MOUSELAST).contains(&message);
    let is_panel_open = panel::is_open() && !overlay::is_open();

    if !is_panel_open {
        IS_ON_PANEL.store(false, Ordering::SeqCst);
    } else if message == WM_INPUT && is_raw_input_for_panel(lparam) {
        return DefWindowProcW(window, message, wparam, lparam);
    } else if give_to_panel(original, window, message, wparam, lparam) {
        return 0;
    }

    // Windows' own cursors instead of the game's while the mouse is on the panel
    if message == WM_SETCURSOR && is_panel_open && panel::show_cursor(lparam) {
        return 1;
    }

    let is_ours = is_mouse && !overlay::is_open();

    if is_ours {
        handle_input(window, message, wparam, lparam);
    }

    let result = CallWindowProcW(original, window, message, wparam, lparam);

    if is_ours && message == WM_RBUTTONUP && is_on_penguin(get_point(lparam)) {
        open_menu(window);
    }

    if message == WM_WINDOWPOSCHANGED {
        place();

        panel::place();
    }

    result
}
