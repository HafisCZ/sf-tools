use std::ptr::null_mut;
use std::sync::{Mutex, Once};
use std::time::Instant;

use windows_sys::core::PCWSTR;
use windows_sys::Win32::Foundation::{HWND, LPARAM, POINT, WPARAM};
use windows_sys::Win32::Graphics::Gdi::ScreenToClient;
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetKeyState, VK_CONTROL, VK_MENU, VK_SHIFT};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    KillTimer, LoadCursorW, SetCursor, SetTimer, HTCLIENT, IDC_APPSTARTING, IDC_ARROW, IDC_CROSS,
    IDC_HAND, IDC_IBEAM, IDC_NO, IDC_SIZEALL, IDC_SIZENESW, IDC_SIZENS, IDC_SIZENWSE, IDC_SIZEWE,
    IDC_UPARROW, IDC_WAIT, WM_CHAR, WM_KEYDOWN, WM_KEYUP, WM_LBUTTONDBLCLK, WM_LBUTTONDOWN,
    WM_LBUTTONUP, WM_MOUSEMOVE, WM_MOUSEWHEEL, WM_RBUTTONDOWN, WM_RBUTTONUP,
};

use crate::browser::{Browser, Event};
use crate::paint::{rgb, Area, Canvas, Point};
use crate::settings::{self, log};
use crate::unity::{self, Picture, Texture};
use crate::{hook, penguin, server};

#[derive(Clone, Copy, PartialEq)]
enum Target {
    Close,
    Page,
    Shade,
}

struct Layout {
    width: f32,
    height: f32,
    margin: f32,
    scale: f32,
}

// The textures of the shade and the penguin are only kept so their pictures stay drawn
struct Panel {
    browser: Browser,
    shade: Picture,
    _shade_texture: Texture,
    close: Picture,
    close_texture: Texture,
    close_hover_texture: Texture,
    waiting: Picture,
    _waiting_texture: Texture,
    page: Option<Picture>,
    page_texture: Option<Texture>,
    is_open: bool,
    has_new_frame: bool,
    can_rotate: bool,
    hovered: Target,
    pressed: Option<Target>,
    // The cursor the page asks for, as Steam numbers it
    page_cursor: u32,
    opened: Instant,
    layout: Layout,
}

static PANEL: Mutex<Option<Panel>> = Mutex::new(None);

const MARGIN: f32 = 40.0;
const CLOSE_SIZE: f32 = 40.0;
const WAITING_SIZE: f32 = 100.0;

fn draw_close(scale: f32, opacity: f32) -> Canvas {
    let side = (CLOSE_SIZE * scale).round();
    let unit = 1.6 * scale;
    let corner = side / 2.0 - 5.0 * unit;

    let at = |x: f32, y: f32| Point {
        x: corner + x * unit,
        y: corner + y * unit,
    };

    let mut canvas = Canvas::new(side as usize, side as usize);

    canvas.lines(
        &[[at(1.0, 1.0), at(9.0, 9.0)], [at(9.0, 1.0), at(1.0, 9.0)]],
        1.6 * unit,
        rgb(255, 255, 255, opacity),
    );

    canvas
}

fn draw_shade() -> Canvas {
    let mut canvas = Canvas::new(1, 1);

    canvas.rounded_box(
        Area {
            left: 0.0,
            top: 0.0,
            width: 1.0,
            height: 1.0,
        },
        0.0,
        rgb(0, 0, 0, 1.0),
    );

    canvas
}

fn get_layout() -> Layout {
    let spot = unsafe { penguin::get_spot() };

    Layout {
        width: spot.width as f32,
        height: spot.height as f32,
        margin: (MARGIN * spot.scale).round(),
        scale: spot.scale,
    }
}

impl Layout {
    fn page_width(&self) -> f32 {
        (self.width - self.margin * 2.0).max(100.0)
    }

    fn page_height(&self) -> f32 {
        (self.height - self.margin * 2.0).max(100.0)
    }

    fn close_side(&self) -> f32 {
        (CLOSE_SIZE * self.scale).round()
    }

    fn find_target(&self, point: POINT) -> Target {
        let x = point.x as f32;
        let y = point.y as f32;

        if x >= self.width - self.close_side() && y < self.close_side() {
            Target::Close
        } else if x >= self.margin
            && y >= self.margin
            && x < self.margin + self.page_width()
            && y < self.margin + self.page_height()
        {
            Target::Page
        } else {
            Target::Shade
        }
    }
}

unsafe fn create_panel() -> Option<Panel> {
    if !unity::can_stream() {
        return None;
    }

    let origin = settings::get_origin(&settings::read())?;
    let url = format!("{origin}/index.html?sync={}", server::ADDRESS);
    let browser = Browser::start(&origin, &url)?;

    let layout = get_layout();
    let shade_texture = Texture::new(&draw_shade())?;
    let close_texture = Texture::new(&draw_close(layout.scale, 0.85))?;
    let close_hover_texture = Texture::new(&draw_close(layout.scale, 1.0))?;
    let waiting_side = (WAITING_SIZE * layout.scale).round();
    let waiting_texture = Texture::new(&penguin::draw(waiting_side as i32, waiting_side as i32))?;

    let waiting_center = Point {
        x: waiting_side / 2.0,
        y: waiting_side / 2.0,
    };

    let panel = Panel {
        shade: Picture::new(&shade_texture, Point::default())?,
        close: Picture::new(&close_texture, Point::default())?,
        waiting: Picture::new(&waiting_texture, waiting_center)?,
        _shade_texture: shade_texture,
        close_texture,
        close_hover_texture,
        _waiting_texture: waiting_texture,
        browser,
        page: None,
        page_texture: None,
        is_open: false,
        has_new_frame: false,
        can_rotate: unity::can_rotate(),
        hovered: Target::Shade,
        pressed: None,
        page_cursor: 0,
        opened: Instant::now(),
        layout,
    };

    panel.shade.set_opacity(0.55);
    panel.waiting.set_opacity(0.65);

    Some(panel)
}

unsafe fn place_panel(panel: &mut Panel) {
    let layout = get_layout();

    panel.shade.set_position(0.0, 0.0);
    panel.shade.set_size(layout.width, layout.height);

    panel
        .close
        .set_position(layout.width - layout.close_side(), 0.0);

    panel.waiting.set_position(
        (layout.margin + layout.page_width() / 2.0).round(),
        (layout.margin + layout.page_height() / 2.0).round(),
    );

    if let Some(page) = &panel.page {
        page.set_position(layout.margin, layout.margin);
    }

    panel.browser.set_size(
        layout.page_width() as u32,
        layout.page_height() as u32,
        layout.scale,
    );

    panel.layout = layout;
}

unsafe fn show(panel: &Panel, is_visible: bool) {
    let has_page = panel.page.is_some();

    panel.shade.set_visible(is_visible);
    panel.close.set_visible(is_visible);
    panel.waiting.set_visible(is_visible && !has_page);

    if let Some(page) = &panel.page {
        page.set_visible(is_visible);
    }
}

static UPLOAD_FAILURE: Once = Once::new();

unsafe fn upload(panel: &mut Panel) {
    let frame = &panel.browser.frame;
    if frame.width == 0 || frame.height == 0 {
        return;
    }

    let has_size = panel.page_texture.as_ref().is_some_and(|texture| {
        texture.width() as usize == frame.width && texture.height() as usize == frame.height
    });

    if !has_size {
        let Some(texture) = Texture::live(frame.width, frame.height) else {
            return;
        };

        if let Some(page) = &panel.page {
            page.set_texture(&texture);
            page.set_size(frame.width as f32, frame.height as f32);
        } else {
            let Some(page) = Picture::new(&texture, Point::default()) else {
                return;
            };

            page.set_position(panel.layout.margin, panel.layout.margin);

            panel.page = Some(page);
            panel.waiting.set_visible(false);
        }

        panel.page_texture = Some(texture);
    }

    let is_loaded = panel
        .page_texture
        .as_ref()
        .is_some_and(|texture| texture.load(&panel.browser.frame.pixels));

    if !is_loaded {
        UPLOAD_FAILURE.call_once(|| log("Could not upload the page picture"));
        return;
    }

    panel.has_new_frame = false;
}

// One turn takes as long as the site's own loading penguin
unsafe fn spin(panel: &Panel) {
    if panel.can_rotate && panel.page.is_none() {
        let turns = panel.opened.elapsed().as_secs_f32() / 1.2;

        panel.waiting.set_rotation(turns.fract() * 360.0);
    }
}

fn get_cursor_name(panel: &Panel) -> PCWSTR {
    match panel.hovered {
        Target::Close => IDC_HAND,
        Target::Shade => IDC_ARROW,
        Target::Page => match panel.page_cursor {
            3 => IDC_IBEAM,
            4 => IDC_WAIT,
            5 => IDC_APPSTARTING,
            6 => IDC_CROSS,
            7 => IDC_UPARROW,
            8 | 9 => IDC_SIZENWSE,
            10 | 11 => IDC_SIZENESW,
            12 | 13 | 16 => IDC_SIZEWE,
            14 | 15 | 17 => IDC_SIZENS,
            18 => IDC_SIZEALL,
            19 => IDC_NO,
            20 => IDC_HAND,
            _ => IDC_ARROW,
        },
    }
}

unsafe fn apply_cursor(panel: &Panel) {
    SetCursor(LoadCursorW(null_mut(), get_cursor_name(panel)));
}

// True when it set the cursor, the game's own one stays away while the panel is open
pub unsafe fn show_cursor(lparam: LPARAM) -> bool {
    if (lparam & 0xFFFF) as u32 != HTCLIENT {
        return false;
    }

    let guard = PANEL.lock().unwrap();

    let Some(panel) = guard.as_ref().filter(|panel| panel.is_open) else {
        return false;
    };

    apply_cursor(panel);

    true
}

unsafe fn open_outside(url: &str) {
    if url.starts_with("https://") || url.starts_with("http://") {
        penguin::open_address(url);
    }
}

// High numbers, so that they don't replace the game's own timers
const PANEL_TIMER: usize = 0x5F7004;

unsafe extern "system" fn pump(_window: HWND, _message: u32, _timer: usize, _time: u32) {
    if hook::has_ended() {
        return;
    }

    let mut guard = PANEL.lock().unwrap();

    let Some(panel) = guard.as_mut() else {
        return;
    };

    for event in panel.browser.update() {
        match event {
            Event::Painted => panel.has_new_frame = true,
            Event::OpenOutside(url) => open_outside(&url),
            Event::Cursor(cursor) => {
                panel.page_cursor = cursor;

                if panel.is_open && panel.hovered == Target::Page {
                    apply_cursor(panel);
                }
            }
        }
    }

    if !panel.is_open {
        return;
    }

    spin(panel);

    if panel.has_new_frame {
        upload(panel);
    }
}

pub fn is_open() -> bool {
    PANEL
        .lock()
        .unwrap()
        .as_ref()
        .is_some_and(|panel| panel.is_open)
}

// False when Steam's browser or the game's engine can't show it
pub unsafe fn open() -> bool {
    let mut guard = PANEL.lock().unwrap();

    if guard.is_none() {
        *guard = create_panel();
    }

    let Some(panel) = guard.as_mut() else {
        log("The panel could not start, the tools open in the browser");
        return false;
    };

    panel.is_open = true;
    panel.pressed = None;
    panel.opened = Instant::now();

    place_panel(panel);
    show(panel, true);

    if panel.page.is_some() {
        upload(panel);
    }

    apply_cursor(panel);

    drop(guard);

    penguin::set_visible(false);

    SetTimer(
        penguin::get_spot().game as HWND,
        PANEL_TIMER,
        10,
        Some(pump),
    );

    true
}

pub unsafe fn close() {
    let mut guard = PANEL.lock().unwrap();

    let Some(panel) = guard.as_mut().filter(|panel| panel.is_open) else {
        return;
    };

    panel.is_open = false;

    show(panel, false);

    drop(guard);

    penguin::set_visible(true);

    // Keeps reading Steam's callbacks, the page goes on running while the panel is closed
    SetTimer(
        penguin::get_spot().game as HWND,
        PANEL_TIMER,
        100,
        Some(pump),
    );
}

// The game's window still gets messages while the game ends
pub unsafe fn place() {
    if hook::has_ended() {
        return;
    }

    if let Some(panel) = PANEL.lock().unwrap().as_mut().filter(|panel| panel.is_open) {
        place_panel(panel);
    }
}

fn get_point(lparam: LPARAM) -> POINT {
    POINT {
        x: (lparam & 0xFFFF) as i16 as i32,
        y: ((lparam >> 16) & 0xFFFF) as i16 as i32,
    }
}

unsafe fn get_modifiers() -> i32 {
    let is_down = |key: u16| GetKeyState(key as i32) < 0;

    is_down(VK_MENU) as i32 | (is_down(VK_CONTROL) as i32) << 1 | (is_down(VK_SHIFT) as i32) << 2
}

unsafe fn hover(panel: &mut Panel, target: Target) {
    if panel.hovered == target {
        return;
    }

    if panel.hovered == Target::Close || target == Target::Close {
        panel.close.set_texture(if target == Target::Close {
            &panel.close_hover_texture
        } else {
            &panel.close_texture
        });
    }

    panel.hovered = target;
}

pub unsafe fn handle_input(window: HWND, message: u32, wparam: WPARAM, lparam: LPARAM) {
    let mut guard = PANEL.lock().unwrap();

    let Some(panel) = guard.as_mut().filter(|panel| panel.is_open) else {
        return;
    };

    let mut point = get_point(lparam);

    // The wheel comes with screen coordinates
    if message == WM_MOUSEWHEEL {
        ScreenToClient(window, &mut point);
    }

    let target = panel.layout.find_target(point);
    let x = point.x - panel.layout.margin as i32;
    let y = point.y - panel.layout.margin as i32;

    let mut is_closing = false;

    match message {
        WM_MOUSEMOVE => {
            hover(panel, target);

            if target == Target::Page || panel.pressed == Some(Target::Page) {
                panel.browser.move_mouse(x, y);
            }
        }
        WM_LBUTTONDOWN | WM_LBUTTONDBLCLK => {
            panel.pressed = Some(target);

            if target == Target::Page {
                panel.browser.move_mouse(x, y);
                panel.browser.press_mouse(0, message == WM_LBUTTONDBLCLK);
            }
        }
        WM_LBUTTONUP => match panel.pressed.take() {
            Some(Target::Page) => panel.browser.release_mouse(0),
            Some(pressed) => is_closing = pressed == target,
            None => {}
        },
        WM_RBUTTONDOWN if target == Target::Page => panel.browser.press_mouse(1, false),
        WM_RBUTTONUP if target == Target::Page => panel.browser.release_mouse(1),
        WM_MOUSEWHEEL if target == Target::Page => {
            panel.browser.move_mouse(x, y);

            // Steam scrolls about 200 pixels per notch, Chrome about 100
            panel
                .browser
                .turn_wheel(((wparam >> 16) & 0xFFFF) as i16 as i32 / 2);
        }
        WM_KEYDOWN => panel.browser.press_key(wparam as u32, get_modifiers()),
        WM_KEYUP => panel.browser.release_key(wparam as u32, get_modifiers()),
        // The other control characters are already handled by the pressed key
        WM_CHAR if wparam >= 32 || wparam == 13 => {
            let modifiers = get_modifiers();

            // Right Alt counts as Ctrl and Alt, the page would take the character as a shortcut
            let modifiers = if modifiers & 3 == 3 {
                modifiers & 4
            } else {
                modifiers
            };

            panel.browser.type_character(wparam as u32, modifiers);
        }
        _ => {}
    }

    drop(guard);

    if is_closing {
        close();
    }
}

// Drops the page, the next open loads it again
pub unsafe fn clear() {
    close();

    if let Some(panel) = PANEL.lock().unwrap().take() {
        KillTimer(penguin::get_spot().game as HWND, PANEL_TIMER);

        panel.browser.stop();
    }
}
