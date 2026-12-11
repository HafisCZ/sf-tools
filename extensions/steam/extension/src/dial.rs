use std::ptr::{null, null_mut};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Mutex;
use std::time::Instant;

use windows_sys::Win32::Foundation::{HWND, LPARAM, LRESULT, POINT, RECT, SIZE, WPARAM};
use windows_sys::Win32::Graphics::Gdi::{
    CreateCompatibleDC, CreateDIBSection, DeleteDC, DeleteObject, GetDC, ReleaseDC, SelectObject,
    AC_SRC_ALPHA, AC_SRC_OVER, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, BLENDFUNCTION, DIB_RGB_COLORS,
};
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::UI::Controls::WM_MOUSELEAVE;
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
    GetCapture, ReleaseCapture, SetCapture, TrackMouseEvent, TME_LEAVE, TRACKMOUSEEVENT,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, KillTimer, LoadCursorW, RegisterClassW, SetTimer, ShowWindow,
    UpdateLayeredWindow, HTCLIENT, HTTRANSPARENT, IDC_HAND, MA_NOACTIVATE, SW_HIDE,
    SW_SHOWNOACTIVATE, ULW_ALPHA, WM_CAPTURECHANGED, WM_LBUTTONDOWN, WM_LBUTTONUP,
    WM_MOUSEACTIVATE, WM_MOUSEMOVE, WM_NCHITTEST, WM_TIMER, WNDCLASSW, WS_EX_LAYERED,
    WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_POPUP,
};

use steam_shared::wide;

use crate::paint::{self, rgb, Area, Canvas, Color, Point};
use crate::penguin::{self, get_cursor};
use crate::tools::Tool;

#[derive(Default)]
struct Sprite {
    canvas: Canvas,
    // Button centre on the canvas
    origin: Point,
}

struct Button {
    // None for the close button
    tool: Option<Tool>,
    // Centre in the game picture
    center: Point,
    // Name chip around the centre
    chip: Option<Chip>,
    sprite: Sprite,
    hover_sprite: Sprite,
}

struct Dial {
    buttons: Vec<Button>,
    scale: f32,
    // Side the chips were drawn on, None before the first drawing
    drawn_right: Option<bool>,
    // Game picture start on the screen
    game: POINT,
    // Window box inside the game picture
    area: RECT,
    hovered: Option<usize>,
    pressed: Option<usize>,
    opened: Instant,
}

static DIAL: Mutex<Option<Dial>> = Mutex::new(None);
static WINDOW: AtomicUsize = AtomicUsize::new(0);

const BUTTON_RADIUS: f32 = 22.0;

#[derive(Clone, Copy)]
struct Chip {
    // Snapped across like the browser layout, not down where CSS moves it with a translate
    area: Area,
    // The browser leaves the text where the layout put it
    text_left: f32,
}

fn get_chip(name: &str, scale: f32, is_right: bool) -> Chip {
    let width = paint::measure_text(name, 13.0 * scale) + 18.0 * scale;
    let height = 27.0 * scale;

    // 10px past the 1px border of the button
    let gap = (BUTTON_RADIUS - 1.0 + 10.0) * scale;

    let left = if is_right { gap } else { -gap - width };

    let snap = |value: f32| (value + 0.5).floor();

    Chip {
        area: Area {
            left: snap(left),
            top: -height / 2.0,
            width: snap(left + width) - snap(left),
            height,
        },
        text_left: left + 9.0 * scale,
    }
}

fn draw_button(tool: Option<&Tool>, scale: f32, is_right: bool, background: Color) -> Sprite {
    let radius = BUTTON_RADIUS * scale;
    let blur = 16.0 * scale;
    let offset = 6.0 * scale;

    // The shadow fades out within three deviations of half the blur
    let reach = radius + blur * 1.5;

    let chip = tool.map(|tool| get_chip(&tool.name, scale, is_right));

    let mut left = -reach;
    let mut right = reach;

    if let Some(chip) = &chip {
        left = left.min(chip.area.left);
        right = right.max(chip.area.left + chip.area.width);
    }

    let origin = Point {
        x: (-left).ceil(),
        y: (reach - offset).ceil(),
    };

    let mut canvas = Canvas::new(
        (origin.x + right).ceil() as usize,
        (origin.y + reach + offset).ceil() as usize,
    );

    canvas.circle_shadow(origin, radius, offset, blur, rgb(0, 0, 0, 0.45));
    canvas.circle(origin, radius, background);
    canvas.circle_border(origin, radius, scale, rgb(255, 255, 255, 0.08));

    match tool {
        Some(tool) => {
            if let Some(picture) = &tool.picture {
                let size = (34.0 * scale).round();

                canvas.picture(
                    picture,
                    (origin.x - size / 2.0).round() as i64,
                    (origin.y - size / 2.0).round() as i64,
                    size as usize,
                    size as usize,
                );
            }
        }
        None => {
            // The cross is drawn on 10 units shown 14px wide
            let unit = 1.4 * scale;
            let corner = Point {
                x: origin.x - 7.0 * scale,
                y: origin.y - 7.0 * scale,
            };

            let at = |x: f32, y: f32| Point {
                x: corner.x + x * unit,
                y: corner.y + y * unit,
            };

            canvas.lines(
                &[[at(1.0, 1.0), at(9.0, 9.0)], [at(9.0, 1.0), at(1.0, 9.0)]],
                1.6 * unit,
                rgb(255, 255, 255, 0.7),
            );
        }
    }

    if let Some(chip) = chip {
        let name = tool.map_or("", |tool| tool.name.as_str());

        let area = Area {
            left: origin.x + chip.area.left,
            top: origin.y + chip.area.top,
            width: chip.area.width,
            height: chip.area.height,
        };

        canvas.rounded_box(area, 4.0 * scale, rgb(11, 12, 12, 0.9));
        canvas.rounded_border(area, 4.0 * scale, scale, rgb(255, 255, 255, 0.08));

        // Chrome puts the baseline on a whole pixel
        let baseline =
            (area.top + 5.0 * scale + paint::get_baseline(13.0 * scale, 17.0 * scale) + 0.5)
                .floor();

        canvas.text(
            name,
            origin.x + chip.text_left,
            baseline,
            13.0 * scale,
            rgb(255, 255, 255, 0.9),
        );
    }

    Sprite { canvas, origin }
}

const ANIMATION_TIMER: usize = 1;

fn get_progress(dial: &Dial) -> f32 {
    (dial.opened.elapsed().as_secs_f32() / 0.06).min(1.0)
}

// CSS ease-out, cubic-bezier(0, 0, 0.58, 1)
fn ease_out(progress: f32) -> f32 {
    let mut low = 0.0f32;
    let mut high = 1.0f32;

    for _ in 0..24 {
        let middle = (low + high) / 2.0;
        let x = 3.0 * (1.0 - middle) * middle * middle * 0.58 + middle.powi(3);

        if x < progress {
            low = middle;
        } else {
            high = middle;
        }
    }

    let t = (low + high) / 2.0;

    3.0 * (1.0 - t) * t * t + t.powi(3)
}

unsafe fn present(window: HWND, position: POINT, size: SIZE, pixels: &[u8]) {
    if size.cx <= 0 || size.cy <= 0 {
        return;
    }

    let screen = GetDC(null_mut());
    let context = CreateCompatibleDC(screen);

    let mut info: BITMAPINFO = std::mem::zeroed();

    info.bmiHeader.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
    info.bmiHeader.biWidth = size.cx;
    info.bmiHeader.biHeight = -size.cy;
    info.bmiHeader.biPlanes = 1;
    info.bmiHeader.biBitCount = 32;
    info.bmiHeader.biCompression = BI_RGB;

    let mut bits = null_mut();
    let bitmap = CreateDIBSection(context, &info, DIB_RGB_COLORS, &mut bits, null_mut(), 0);

    std::ptr::copy_nonoverlapping(pixels.as_ptr(), bits as *mut u8, pixels.len());

    let previous = SelectObject(context, bitmap);

    let start = POINT { x: 0, y: 0 };

    let blend = BLENDFUNCTION {
        BlendOp: AC_SRC_OVER as u8,
        BlendFlags: 0,
        SourceConstantAlpha: 255,
        AlphaFormat: AC_SRC_ALPHA as u8,
    };

    UpdateLayeredWindow(
        window, screen, &position, &size, context, &start, 0, &blend, ULW_ALPHA,
    );

    SelectObject(context, previous);
    DeleteObject(bitmap);
    DeleteDC(context);
    ReleaseDC(null_mut(), screen);
}

// Never holds the lock while Windows calls back into the dial window
unsafe fn render() {
    let guard = DIAL.lock().unwrap();

    let Some(dial) = guard.as_ref() else {
        return;
    };

    let eased = ease_out(get_progress(dial));

    let size = SIZE {
        cx: dial.area.right - dial.area.left,
        cy: dial.area.bottom - dial.area.top,
    };

    let position = POINT {
        x: dial.game.x + dial.area.left,
        y: dial.game.y + dial.area.top,
    };

    let mut canvas = Canvas::new(size.cx.max(0) as usize, size.cy.max(0) as usize);

    for (index, button) in dial.buttons.iter().enumerate() {
        let sprite = if dial.hovered == Some(index) {
            &button.hover_sprite
        } else {
            &button.sprite
        };

        let to = Point {
            x: button.center.x - dial.area.left as f32,
            y: button.center.y - dial.area.top as f32,
        };

        canvas.draw(&sprite.canvas, sprite.origin, to, 0.6 + 0.4 * eased, eased);
    }

    let pixels = canvas.to_bgra();

    drop(guard);

    present(
        WINDOW.load(Ordering::SeqCst) as HWND,
        position,
        size,
        &pixels,
    );
}

// Lays the dial out from the penguin, like the page does on every resize
pub unsafe fn place() {
    let is_open = DIAL.lock().unwrap().is_some();
    if !is_open {
        return;
    }

    let spot = penguin::get_spot();

    let mut guard = DIAL.lock().unwrap();

    let Some(dial) = guard.as_mut() else {
        return;
    };

    let scale = dial.scale;
    let is_right = spot.x < spot.width as f32 / 2.0;
    let step = if spot.y < spot.height as f32 / 2.0 {
        52.0 * scale
    } else {
        -52.0 * scale
    };

    if dial.drawn_right != Some(is_right) {
        for button in &mut dial.buttons {
            let tool = button.tool.as_ref();

            button.chip = tool.map(|tool| get_chip(&tool.name, scale, is_right));
            button.sprite = draw_button(tool, scale, is_right, rgb(27, 28, 29, 0.85));
            button.hover_sprite = draw_button(tool, scale, is_right, rgb(60, 61, 62, 0.95));
        }

        dial.drawn_right = Some(is_right);
    }

    let mut area = RECT {
        left: i32::MAX,
        top: i32::MAX,
        right: i32::MIN,
        bottom: i32::MIN,
    };

    for (index, button) in dial.buttons.iter_mut().enumerate() {
        button.center = Point {
            x: spot.x.round(),
            y: (spot.y + step * index as f32).round(),
        };

        let left = (button.center.x - button.sprite.origin.x) as i32;
        let top = (button.center.y - button.sprite.origin.y) as i32;

        area.left = area.left.min(left);
        area.top = area.top.min(top);
        area.right = area.right.max(left + button.sprite.canvas.width as i32);
        area.bottom = area.bottom.max(top + button.sprite.canvas.height as i32);
    }

    // Cut to the game picture, like the page cuts it at its edge
    dial.area = RECT {
        left: area.left.max(0),
        top: area.top.max(0),
        right: area.right.min(spot.width),
        bottom: area.bottom.min(spot.height),
    };

    dial.game = POINT {
        x: spot.left,
        y: spot.top,
    };

    drop(guard);

    render();
}

unsafe fn get_window(game: usize) -> HWND {
    let existing = WINDOW.load(Ordering::SeqCst);
    if existing != 0 {
        return existing as HWND;
    }

    let instance = GetModuleHandleW(null());
    let class_name = wide("SFToolsDial");

    let mut class: WNDCLASSW = std::mem::zeroed();

    class.lpfnWndProc = Some(handle_message);
    class.hInstance = instance;
    class.hCursor = LoadCursorW(null_mut(), IDC_HAND);
    class.lpszClassName = class_name.as_ptr();

    RegisterClassW(&class);

    let window = CreateWindowExW(
        WS_EX_LAYERED | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE,
        class_name.as_ptr(),
        null(),
        WS_POPUP,
        0,
        0,
        0,
        0,
        game as HWND,
        null_mut(),
        instance,
        null(),
    );

    WINDOW.store(window as usize, Ordering::SeqCst);

    window
}

// Runs on the game thread, the close button comes first like in the page
pub unsafe fn open(tools: Vec<Tool>) {
    let spot = penguin::get_spot();
    let window = get_window(spot.game);

    let buttons = std::iter::once(None)
        .chain(tools.into_iter().map(Some))
        .map(|tool| Button {
            tool,
            center: Point::default(),
            chip: None,
            sprite: Sprite::default(),
            hover_sprite: Sprite::default(),
        })
        .collect();

    *DIAL.lock().unwrap() = Some(Dial {
        buttons,
        scale: spot.scale,
        drawn_right: None,
        game: POINT { x: 0, y: 0 },
        area: std::mem::zeroed(),
        hovered: None,
        pressed: None,
        opened: Instant::now(),
    });

    place();

    ShowWindow(window, SW_SHOWNOACTIVATE);
    SetTimer(window, ANIMATION_TIMER, 10, None);

    penguin::set_visible(false);
}

pub unsafe fn close() {
    let window = WINDOW.load(Ordering::SeqCst) as HWND;
    let was_open = DIAL.lock().unwrap().take().is_some();
    if !was_open {
        return;
    }

    if GetCapture() == window {
        ReleaseCapture();
    }

    KillTimer(window, ANIMATION_TIMER);
    ShowWindow(window, SW_HIDE);

    penguin::set_visible(true);
}

// Button under the screen point, a later one wins like it is painted later
fn find_button(point: POINT) -> Option<usize> {
    let guard = DIAL.lock().unwrap();
    let dial = guard.as_ref()?;

    let x = point.x - dial.game.x;
    let y = point.y - dial.game.y;
    if x < dial.area.left || x >= dial.area.right || y < dial.area.top || y >= dial.area.bottom {
        return None;
    }

    let radius = BUTTON_RADIUS * dial.scale;

    dial.buttons.iter().rposition(|button| {
        let from_x = x as f32 + 0.5 - button.center.x;
        let from_y = y as f32 + 0.5 - button.center.y;

        from_x * from_x + from_y * from_y <= radius * radius
            || button.chip.is_some_and(|chip| {
                from_x >= chip.area.left
                    && from_x < chip.area.left + chip.area.width
                    && from_y >= chip.area.top
                    && from_y < chip.area.top + chip.area.height
            })
    })
}

unsafe fn set_hovered(hovered: Option<usize>) {
    let mut guard = DIAL.lock().unwrap();

    let Some(dial) = guard.as_mut() else {
        return;
    };

    if dial.hovered == hovered {
        return;
    }

    dial.hovered = hovered;

    drop(guard);

    render();
}

unsafe fn press(index: usize) {
    let tool = DIAL
        .lock()
        .unwrap()
        .as_ref()
        .and_then(|dial| dial.buttons[index].tool.clone());

    close();

    if let Some(tool) = tool {
        penguin::open_tool(&tool.name, &tool.path);
    }
}

unsafe extern "system" fn handle_message(
    window: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    match message {
        // A click on the dial must not take the keyboard away from the game
        WM_MOUSEACTIVATE => return MA_NOACTIVATE as LRESULT,
        // Outside the buttons the game gets the mouse, like the page under the dial
        WM_NCHITTEST => {
            let point = POINT {
                x: (lparam & 0xFFFF) as i16 as i32,
                y: ((lparam >> 16) & 0xFFFF) as i16 as i32,
            };

            return if find_button(point).is_some() {
                HTCLIENT as LRESULT
            } else {
                HTTRANSPARENT as LRESULT
            };
        }
        WM_MOUSEMOVE => {
            let mut track = TRACKMOUSEEVENT {
                cbSize: std::mem::size_of::<TRACKMOUSEEVENT>() as u32,
                dwFlags: TME_LEAVE,
                hwndTrack: window,
                dwHoverTime: 0,
            };

            TrackMouseEvent(&mut track);

            set_hovered(find_button(get_cursor()));
        }
        WM_MOUSELEAVE => set_hovered(None),
        WM_LBUTTONDOWN => {
            let pressed = find_button(get_cursor());

            if let Some(dial) = DIAL.lock().unwrap().as_mut() {
                dial.pressed = pressed;
            }

            SetCapture(window);
        }
        WM_LBUTTONUP => {
            let pressed = DIAL
                .lock()
                .unwrap()
                .as_mut()
                .and_then(|dial| dial.pressed.take());

            ReleaseCapture();

            // A click needs the press and the release on the same button, like in the page
            if let Some(index) = pressed {
                if find_button(get_cursor()) == Some(index) {
                    press(index);
                }
            }
        }
        WM_CAPTURECHANGED => {
            if let Some(dial) = DIAL.lock().unwrap().as_mut() {
                dial.pressed = None;
            }
        }
        WM_TIMER => {
            render();

            let is_done = DIAL
                .lock()
                .unwrap()
                .as_ref()
                .is_none_or(|dial| get_progress(dial) >= 1.0);

            if is_done {
                KillTimer(window, ANIMATION_TIMER);
            }
        }
        _ => {}
    }

    DefWindowProcW(window, message, wparam, lparam)
}
