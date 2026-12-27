use std::ptr::null_mut;
use std::sync::{Mutex, Once};
use std::time::Instant;

use windows_sys::core::PCWSTR;
use windows_sys::Win32::Foundation::{HWND, LPARAM, POINT, WPARAM};
use windows_sys::Win32::Graphics::Gdi::ScreenToClient;
use windows_sys::Win32::System::SystemServices::{MK_LBUTTON, MK_MBUTTON, MK_RBUTTON};
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetKeyState, VK_CONTROL, VK_MENU, VK_SHIFT};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    KillTimer, LoadCursorW, SetCursor, SetTimer, HTCLIENT, IDC_APPSTARTING, IDC_ARROW, IDC_CROSS,
    IDC_HAND, IDC_IBEAM, IDC_NO, IDC_SIZEALL, IDC_SIZENESW, IDC_SIZENS, IDC_SIZENWSE, IDC_SIZEWE,
    IDC_UPARROW, IDC_WAIT, WM_CHAR, WM_KEYDOWN, WM_KEYUP, WM_LBUTTONDBLCLK, WM_LBUTTONDOWN,
    WM_LBUTTONUP, WM_MBUTTONDOWN, WM_MOUSEMOVE, WM_MOUSEWHEEL, WM_RBUTTONDOWN, WM_RBUTTONUP,
};

use crate::browser::{Browser, Event};
use crate::paint::{rgb, Area, Canvas, Color, Point};
use crate::settings::{self, log, Place, Size};
use crate::unity::{self, Picture, Texture};
use crate::{hook, penguin, server};

#[derive(Clone, Copy, PartialEq)]
enum Target {
    Close,
    Resize,
    Bar,
    Corner,
    Page,
    Shade,
    Outside,
}

struct Layout {
    popup: bool,
    width: f32,
    height: f32,
    scale: f32,
    window: Area,
}

struct Button {
    picture: Picture,
    texture: Texture,
    hover_texture: Texture,
}

struct Gesture {
    point: POINT,
    window: Area,
}

// The textures of the plain pictures are only kept so they stay drawn
struct Panel {
    browser: Browser,
    shade: Picture,
    _shade_texture: Texture,
    background: Picture,
    _background_texture: Texture,
    page: Picture,
    page_texture: Option<Texture>,
    bar: Picture,
    _bar_texture: Texture,
    waiting: Picture,
    _waiting_texture: Texture,
    close: Button,
    shrink: Button,
    popup_close: Button,
    enlarge: Button,
    corner: Picture,
    _corner_texture: Texture,
    is_open: bool,
    has_new_frame: bool,
    can_rotate: bool,
    has_keys: bool,
    has_press: Option<bool>,
    hovered: Target,
    pressed: Option<Target>,
    gesture: Option<Gesture>,
    page_size: (u32, u32),
    // The cursor the page asks for, as Steam numbers it
    page_cursor: u32,
    opened: Instant,
    layout: Layout,
}

static PANEL: Mutex<Option<Panel>> = Mutex::new(None);

const MARGIN: f32 = 40.0;
const BUTTON_SIZE: f32 = 40.0;
const BUTTON_GAP: f32 = 8.0;
const BAR_HEIGHT: f32 = 36.0;
const CORNER_SIZE: f32 = 16.0;
const WAITING_SIZE: f32 = 100.0;
const MIN_WIDTH: f32 = 320.0;
const MIN_HEIGHT: f32 = 240.0;

const CLOSE_LINES: &[[f32; 4]] = &[[1.0, 1.0, 9.0, 9.0], [9.0, 1.0, 1.0, 9.0]];

const SHRINK_LINES: &[[f32; 4]] = &[
    [9.0, 1.0, 6.0, 4.0],
    [6.0, 1.5, 6.0, 4.0],
    [6.0, 4.0, 8.5, 4.0],
    [1.0, 9.0, 4.0, 6.0],
    [1.5, 6.0, 4.0, 6.0],
    [4.0, 6.0, 4.0, 8.5],
];

const ENLARGE_LINES: &[[f32; 4]] = &[
    [6.0, 4.0, 9.0, 1.0],
    [6.5, 1.0, 9.0, 1.0],
    [9.0, 1.0, 9.0, 3.5],
    [4.0, 6.0, 1.0, 9.0],
    [1.0, 6.5, 1.0, 9.0],
    [1.0, 9.0, 3.5, 9.0],
];

fn draw_icon(lines: &[[f32; 4]], side: f32, icon: f32, opacity: f32) -> Canvas {
    let unit = icon / 10.0;
    let corner = side / 2.0 - 5.0 * unit;

    let at = |x: f32, y: f32| Point {
        x: corner + x * unit,
        y: corner + y * unit,
    };

    let lines: Vec<[Point; 2]> = lines
        .iter()
        .map(|line| [at(line[0], line[1]), at(line[2], line[3])])
        .collect();

    let mut canvas = Canvas::new(side as usize, side as usize);

    canvas.lines(&lines, 1.6 * unit, rgb(255, 255, 255, opacity));

    canvas
}

fn draw_color(color: Color) -> Canvas {
    let mut canvas = Canvas::new(1, 1);

    canvas.rounded_box(
        Area {
            left: 0.0,
            top: 0.0,
            width: 1.0,
            height: 1.0,
        },
        0.0,
        color,
    );

    canvas
}

fn draw_corner(side: f32) -> Canvas {
    let mut canvas = Canvas::new(side as usize, side as usize);

    canvas.corner(side, rgb(255, 255, 255, 0.35));

    canvas
}

impl Button {
    unsafe fn new(lines: &[[f32; 4]], side: f32, icon: f32) -> Option<Button> {
        let texture = Texture::new(&draw_icon(lines, side, icon, 0.85))?;

        Some(Button {
            picture: Picture::new(&texture, Point::default())?,
            hover_texture: Texture::new(&draw_icon(lines, side, icon, 1.0))?,
            texture,
        })
    }

    unsafe fn set_hovered(&self, is_hovered: bool) {
        self.picture.set_texture(if is_hovered {
            &self.hover_texture
        } else {
            &self.texture
        });
    }

    unsafe fn place(&self, area: &Area) {
        self.picture.set_position(area.left, area.top);
    }
}

fn get_layout() -> Layout {
    let spot = unsafe { penguin::get_spot() };
    let settings = settings::read();

    let width = spot.width as f32;
    let height = spot.height as f32;
    let to_pixels = |value: f32| (value * spot.scale).round();

    let window = if settings.popup {
        let window_width = to_pixels(settings.popup_size.width as f32).min(width);
        let window_height = to_pixels(settings.popup_size.height as f32).min(height);

        let position = match &settings.popup_position {
            Some(position) => (
                to_pixels(position.left as f32),
                to_pixels(position.top as f32),
            ),
            None => (
                spot.penguin_right as f32 - window_width,
                spot.penguin_bottom as f32 + to_pixels(8.0),
            ),
        };

        Area {
            left: position.0.min(width - window_width).max(0.0),
            top: position.1.min(height - window_height).max(0.0),
            width: window_width,
            height: window_height,
        }
    } else {
        let margin = to_pixels(MARGIN);

        Area {
            left: margin,
            top: margin,
            width: (width - margin * 2.0).max(100.0),
            height: (height - margin * 2.0).max(100.0),
        }
    };

    Layout {
        popup: settings.popup,
        width,
        height,
        scale: spot.scale,
        window,
    }
}

impl Layout {
    fn to_pixels(&self, value: f32) -> f32 {
        (value * self.scale).round()
    }

    fn bar(&self) -> Area {
        Area {
            height: if self.popup {
                self.to_pixels(BAR_HEIGHT)
            } else {
                0.0
            },
            ..self.window
        }
    }

    fn page(&self) -> Area {
        let bar = self.bar();

        Area {
            top: self.window.top + bar.height,
            height: (self.window.height - bar.height).max(1.0),
            ..self.window
        }
    }

    fn close(&self) -> Area {
        let side = self.to_pixels(if self.popup { BAR_HEIGHT } else { BUTTON_SIZE });

        let right = if self.popup {
            self.window.left + self.window.width
        } else {
            self.width
        };

        Area {
            left: right - side,
            top: if self.popup { self.window.top } else { 0.0 },
            width: side,
            height: side,
        }
    }

    fn resize(&self) -> Area {
        let close = self.close();

        Area {
            left: close.left - close.width - self.to_pixels(BUTTON_GAP),
            ..close
        }
    }

    fn corner(&self) -> Area {
        let side = self.to_pixels(CORNER_SIZE);

        Area {
            left: self.window.left + self.window.width - side,
            top: self.window.top + self.window.height - side,
            width: side,
            height: side,
        }
    }

    fn find_target(&self, point: POINT) -> Target {
        let x = point.x as f32;
        let y = point.y as f32;

        if self.close().contains(x, y) {
            Target::Close
        } else if self.resize().contains(x, y) {
            Target::Resize
        } else if self.popup && self.corner().contains(x, y) {
            Target::Corner
        } else if self.page().contains(x, y) {
            Target::Page
        } else if self.bar().contains(x, y) {
            Target::Bar
        } else if self.popup {
            Target::Outside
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
    let scale = layout.scale;
    let button_side = layout.to_pixels(BUTTON_SIZE);
    let bar_side = layout.to_pixels(BAR_HEIGHT);
    let waiting_side = layout.to_pixels(WAITING_SIZE);

    let waiting_center = Point {
        x: waiting_side / 2.0,
        y: waiting_side / 2.0,
    };

    let shade_texture = Texture::new(&draw_color(rgb(0, 0, 0, 1.0)))?;
    let background_texture = Texture::new(&draw_color(rgb(0x14, 0x14, 0x14, 1.0)))?;
    let bar_texture = Texture::new(&draw_color(rgb(0x1b, 0x1c, 0x1d, 1.0)))?;
    let waiting_texture = Texture::new(&penguin::draw(waiting_side as i32, waiting_side as i32))?;
    let corner_texture = Texture::new(&draw_corner(layout.to_pixels(CORNER_SIZE)))?;

    let panel = Panel {
        shade: Picture::new(&shade_texture, Point::default())?,
        background: Picture::new(&background_texture, Point::default())?,
        page: Picture::new(&background_texture, Point::default())?,
        bar: Picture::new(&bar_texture, Point::default())?,
        waiting: Picture::new(&waiting_texture, waiting_center)?,
        close: Button::new(CLOSE_LINES, button_side, 16.0 * scale)?,
        shrink: Button::new(SHRINK_LINES, button_side, 16.0 * scale)?,
        popup_close: Button::new(CLOSE_LINES, bar_side, 12.0 * scale)?,
        enlarge: Button::new(ENLARGE_LINES, bar_side, 12.0 * scale)?,
        corner: Picture::new(&corner_texture, Point::default())?,
        _shade_texture: shade_texture,
        _background_texture: background_texture,
        _bar_texture: bar_texture,
        _waiting_texture: waiting_texture,
        _corner_texture: corner_texture,
        browser,
        page_texture: None,
        is_open: false,
        has_new_frame: false,
        can_rotate: unity::can_rotate(),
        has_keys: true,
        has_press: None,
        hovered: Target::Outside,
        pressed: None,
        gesture: None,
        page_size: (0, 0),
        page_cursor: 0,
        opened: Instant::now(),
        layout,
    };

    panel.shade.set_opacity(0.55);
    panel.waiting.set_opacity(0.65);

    Some(panel)
}

unsafe fn place_picture(picture: &Picture, area: &Area) {
    picture.set_position(area.left, area.top);
    picture.set_size(area.width, area.height);
}

unsafe fn place_panel(panel: &mut Panel) {
    let layout = get_layout();
    let page = layout.page();
    let corner = layout.corner();

    panel.shade.set_position(0.0, 0.0);
    panel.shade.set_size(layout.width, layout.height);

    place_picture(&panel.background, &layout.window);
    place_picture(&panel.page, &page);
    place_picture(&panel.bar, &layout.bar());

    panel.waiting.set_position(
        (page.left + page.width / 2.0).round(),
        (page.top + page.height / 2.0).round(),
    );

    panel.corner.set_position(corner.left, corner.top);

    if layout.popup {
        panel.popup_close.place(&layout.close());
        panel.enlarge.place(&layout.resize());
    } else {
        panel.close.place(&layout.close());
        panel.shrink.place(&layout.resize());
    }

    panel.layout = layout;
}

unsafe fn resize_page(panel: &mut Panel) {
    let page = panel.layout.page();
    let size = (page.width as u32, page.height as u32);

    if size != panel.page_size {
        panel.page_size = size;
        panel.browser.set_size(size.0, size.1, panel.layout.scale);
    }
}

unsafe fn show(panel: &Panel) {
    let is_open = panel.is_open;
    let is_popup = is_open && panel.layout.popup;
    let is_large = is_open && !panel.layout.popup;
    let has_page = panel.page_texture.is_some();

    panel.shade.set_visible(is_large);
    panel.close.picture.set_visible(is_large);
    panel.shrink.picture.set_visible(is_large);

    panel.background.set_visible(is_popup);
    panel.bar.set_visible(is_popup);
    panel.popup_close.picture.set_visible(is_popup);
    panel.enlarge.picture.set_visible(is_popup);
    panel.corner.set_visible(is_popup);

    panel.page.set_visible(is_open && has_page);
    panel.waiting.set_visible(is_open && !has_page);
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

        panel.page.set_texture(&texture);

        if panel.page_texture.replace(texture).is_none() {
            show(panel);
        }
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
    if panel.can_rotate && panel.page_texture.is_none() {
        let turns = panel.opened.elapsed().as_secs_f32() / 1.2;

        panel.waiting.set_rotation(turns.fract() * 360.0);
    }
}

fn get_cursor_name(panel: &Panel) -> PCWSTR {
    match panel.hovered {
        Target::Close | Target::Resize => IDC_HAND,
        Target::Bar => IDC_SIZEALL,
        Target::Corner => IDC_SIZENWSE,
        Target::Shade | Target::Outside => IDC_ARROW,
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

// True when it set the cursor, the game's own one stays away while the mouse is on the panel
pub unsafe fn show_cursor(lparam: LPARAM) -> bool {
    if (lparam & 0xFFFF) as u32 != HTCLIENT {
        return false;
    }

    let guard = PANEL.lock().unwrap();

    let Some(panel) = guard
        .as_ref()
        .filter(|panel| panel.is_open && panel.hovered != Target::Outside)
    else {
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

    resize_page(panel);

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

pub fn is_large() -> bool {
    PANEL
        .lock()
        .unwrap()
        .as_ref()
        .is_some_and(|panel| panel.is_open && !panel.layout.popup)
}

pub fn has_keys() -> bool {
    PANEL
        .lock()
        .unwrap()
        .as_ref()
        .is_some_and(|panel| panel.is_open && (!panel.layout.popup || panel.has_keys))
}

unsafe fn set_keys(panel: &mut Panel, has_keys: bool) {
    if panel.has_keys != has_keys {
        panel.has_keys = has_keys;
        panel.browser.set_focus(has_keys);
    }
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
    panel.has_press = None;
    panel.opened = Instant::now();

    place_panel(panel);
    show(panel);
    set_keys(panel, true);

    if panel.page_texture.is_some() {
        upload(panel);
    }

    let is_popup = panel.layout.popup;

    hover(
        panel,
        if is_popup {
            Target::Outside
        } else {
            Target::Shade
        },
    );

    if !is_popup {
        apply_cursor(panel);
    }

    drop(guard);

    penguin::set_visible(is_popup);

    SetTimer(
        penguin::get_spot().game as HWND,
        PANEL_TIMER,
        10,
        Some(pump),
    );

    true
}

unsafe fn toggle_popup() {
    settings::update(|settings| settings.popup = !settings.popup);

    let mut guard = PANEL.lock().unwrap();

    let Some(panel) = guard.as_mut().filter(|panel| panel.is_open) else {
        return;
    };

    place_panel(panel);
    show(panel);
    set_keys(panel, true);

    let is_popup = panel.layout.popup;

    hover(
        panel,
        if is_popup {
            Target::Outside
        } else {
            Target::Shade
        },
    );

    drop(guard);

    penguin::set_visible(is_popup);
}

pub unsafe fn close() {
    let mut guard = PANEL.lock().unwrap();

    let Some(panel) = guard.as_mut().filter(|panel| panel.is_open) else {
        return;
    };

    finish_press(panel);

    panel.is_open = false;

    show(panel);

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

// The wheel comes with screen coordinates
unsafe fn get_point(window: HWND, message: u32, lparam: LPARAM) -> POINT {
    let mut point = POINT {
        x: (lparam & 0xFFFF) as i16 as i32,
        y: ((lparam >> 16) & 0xFFFF) as i16 as i32,
    };

    if message == WM_MOUSEWHEEL {
        ScreenToClient(window, &mut point);
    }

    point
}

pub unsafe fn get_modifiers() -> i32 {
    let is_down = |key: u16| GetKeyState(key as i32) < 0;

    is_down(VK_MENU) as i32 | (is_down(VK_CONTROL) as i32) << 1 | (is_down(VK_SHIFT) as i32) << 2
}

unsafe fn hover(panel: &mut Panel, target: Target) {
    if panel.hovered == target {
        return;
    }

    for button in [&panel.close, &panel.popup_close] {
        button.set_hovered(target == Target::Close);
    }

    for button in [&panel.shrink, &panel.enlarge] {
        button.set_hovered(target == Target::Resize);
    }

    panel.hovered = target;
}

unsafe fn finish_press(panel: &mut Panel) {
    match panel.pressed.take() {
        Some(Target::Page) => panel.browser.release_mouse(0),
        Some(Target::Bar | Target::Corner) => settings::save(),
        _ => {}
    }

    panel.gesture = None;
}

unsafe fn drag(panel: &mut Panel, point: POINT) {
    let Some(gesture) = &panel.gesture else {
        return;
    };

    let layout = &panel.layout;
    let window = gesture.window;
    let x = (point.x - gesture.point.x) as f32;
    let y = (point.y - gesture.point.y) as f32;
    let to_place = |value: f32| (value / layout.scale).round() as i32;

    if panel.pressed == Some(Target::Bar) {
        let left = (window.left + x).min(layout.width - window.width).max(0.0);
        let top = (window.top + y).min(layout.height - window.height).max(0.0);

        settings::change(|settings| {
            settings.popup_position = Some(Place {
                top: to_place(top),
                left: to_place(left),
            })
        });
    } else {
        let width = (window.width + x)
            .min(layout.width - window.left)
            .max(layout.to_pixels(MIN_WIDTH));

        let height = (window.height + y)
            .min(layout.height - window.top)
            .max(layout.to_pixels(MIN_HEIGHT));

        settings::change(|settings| {
            settings.popup_position = Some(Place {
                top: to_place(window.top),
                left: to_place(window.left),
            });

            settings.popup_size = Size {
                width: to_place(width),
                height: to_place(height),
            };
        });
    }

    place_panel(panel);
}

pub unsafe fn takes_mouse(window: HWND, message: u32, wparam: WPARAM, lparam: LPARAM) -> bool {
    let mut guard = PANEL.lock().unwrap();

    let Some(panel) = guard.as_mut().filter(|panel| panel.is_open) else {
        return false;
    };

    let point = get_point(window, message, lparam);
    let is_over = panel.layout.find_target(point) != Target::Outside;
    let is_held = wparam & (MK_LBUTTON | MK_MBUTTON | MK_RBUTTON) as WPARAM != 0;

    let is_press = matches!(
        message,
        WM_LBUTTONDOWN | WM_LBUTTONDBLCLK | WM_MBUTTONDOWN | WM_RBUTTONDOWN
    );

    if is_press && panel.has_press.is_none() {
        panel.has_press = Some(is_over);

        set_keys(panel, is_over);
    }

    if message == WM_MOUSEMOVE && !is_held {
        panel.has_press = None;

        finish_press(panel);
    }

    let is_taken = panel.has_press.unwrap_or(is_over);

    if !is_held {
        panel.has_press = None;
    }

    if !is_taken {
        hover(panel, Target::Outside);
    }

    is_taken
}

pub unsafe fn handle_input(window: HWND, message: u32, wparam: WPARAM, lparam: LPARAM) {
    let mut guard = PANEL.lock().unwrap();

    let Some(panel) = guard.as_mut().filter(|panel| panel.is_open) else {
        return;
    };

    let point = get_point(window, message, lparam);
    let target = panel.layout.find_target(point);
    let page = panel.layout.page();
    let x = point.x - page.left as i32;
    let y = point.y - page.top as i32;

    let mut clicked = None;

    match message {
        WM_MOUSEMOVE => match panel.pressed {
            Some(Target::Bar | Target::Corner) => drag(panel, point),
            pressed => {
                hover(panel, target);

                if target == Target::Page || pressed == Some(Target::Page) {
                    panel.browser.move_mouse(x, y);
                }
            }
        },
        WM_LBUTTONDOWN | WM_LBUTTONDBLCLK => {
            panel.pressed = Some(target);

            if target == Target::Page {
                panel.browser.move_mouse(x, y);
                panel.browser.press_mouse(0, message == WM_LBUTTONDBLCLK);
            } else if target == Target::Bar || target == Target::Corner {
                panel.gesture = Some(Gesture {
                    point,
                    window: panel.layout.window,
                });
            }
        }
        WM_LBUTTONUP => {
            clicked = panel.pressed.filter(|pressed| *pressed == target);

            finish_press(panel);
        }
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

    match clicked {
        Some(Target::Close | Target::Shade) => close(),
        Some(Target::Resize) => toggle_popup(),
        _ => {}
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
