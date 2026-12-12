use std::sync::Mutex;
use std::time::Instant;

use windows_sys::Win32::Foundation::{HWND, POINT};
use windows_sys::Win32::UI::WindowsAndMessaging::{KillTimer, SetTimer};

use crate::paint::{self, rgb, Area, Canvas, Color, Point};
use crate::penguin;
use crate::tools::Tool;
use crate::unity::{Padding, Picture, Texture};

struct Sprite {
    canvas: Canvas,
    origin: Point,
}

struct Face {
    picture: Picture,
    texture: Texture,
    hover_texture: Texture,
}

struct Button {
    tool: Option<Tool>,
    center: Point,
    chip: Option<Chip>,
    face: Option<Face>,
}

struct Dial {
    buttons: Vec<Button>,
    scale: f32,
    drawn_right: Option<bool>,
    hovered: Option<usize>,
    pressed: Option<usize>,
    opened: Instant,
}

static DIAL: Mutex<Option<Dial>> = Mutex::new(None);

const BUTTON_RADIUS: f32 = 22.0;

#[derive(Clone, Copy)]
struct Chip {
    area: Area,
    text_left: f32,
}

fn get_chip(name: &str, scale: f32, is_right: bool) -> Chip {
    let width = paint::measure_text(name, 13.0 * scale) + 18.0 * scale;
    let height = 27.0 * scale;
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

fn get_progress(dial: &Dial) -> f32 {
    (dial.opened.elapsed().as_secs_f32() / 0.06).min(1.0)
}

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

unsafe fn show_progress(dial: &Dial) {
    let eased = ease_out(get_progress(dial));

    for face in dial
        .buttons
        .iter()
        .filter_map(|button| button.face.as_ref())
    {
        face.picture.set_scale(0.6 + 0.4 * eased);
        face.picture.set_opacity(eased);
    }
}

unsafe fn create_face(
    tool: Option<&Tool>,
    chip: Option<&Chip>,
    scale: f32,
    is_right: bool,
) -> Option<Face> {
    let sprite = draw_button(tool, scale, is_right, rgb(27, 28, 29, 0.85));
    let hover_sprite = draw_button(tool, scale, is_right, rgb(60, 61, 62, 0.95));

    let texture = Texture::new(&sprite.canvas)?;
    let hover_texture = Texture::new(&hover_sprite.canvas)?;
    let picture = Picture::new(&texture, sprite.origin)?;

    let radius = BUTTON_RADIUS * scale;
    let left = chip.map_or(-radius, |chip| chip.area.left.min(-radius));
    let right = chip.map_or(radius, |chip| {
        (chip.area.left + chip.area.width).max(radius)
    });

    // The shadow does not block clicks
    picture.set_padding(&Padding {
        left: sprite.origin.x + left,
        top: sprite.origin.y - radius,
        right: sprite.canvas.width as f32 - sprite.origin.x - right,
        bottom: sprite.canvas.height as f32 - sprite.origin.y - radius,
    });

    Some(Face {
        picture,
        texture,
        hover_texture,
    })
}

pub fn is_open() -> bool {
    DIAL.lock().unwrap().is_some()
}

pub unsafe fn place() {
    if !is_open() {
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
            button.face = create_face(tool, button.chip.as_ref(), scale, is_right);
        }

        dial.drawn_right = Some(is_right);
        dial.hovered = None;

        show_progress(dial);
    }

    for (index, button) in dial.buttons.iter_mut().enumerate() {
        button.center = Point {
            x: spot.x.round(),
            y: (spot.y + step * index as f32).round(),
        };

        if let Some(face) = &button.face {
            face.picture.set_position(button.center.x, button.center.y);
        }
    }
}

unsafe extern "system" fn animate(window: HWND, _message: u32, timer: usize, _time: u32) {
    let guard = DIAL.lock().unwrap();
    let is_done = guard.as_ref().is_none_or(|dial| get_progress(dial) >= 1.0);

    if let Some(dial) = guard.as_ref() {
        show_progress(dial);
    }

    if is_done {
        KillTimer(window, timer);
    }
}

// High numbers, so that they don't replace the game's own timers
const ANIMATION_TIMER: usize = 0x5F7001;

pub unsafe fn open(tools: Vec<Tool>) {
    let spot = penguin::get_spot();

    let buttons = std::iter::once(None)
        .chain(tools.into_iter().map(Some))
        .map(|tool| Button {
            tool,
            center: Point::default(),
            chip: None,
            face: None,
        })
        .collect();

    *DIAL.lock().unwrap() = Some(Dial {
        buttons,
        scale: spot.scale,
        drawn_right: None,
        hovered: None,
        pressed: None,
        opened: Instant::now(),
    });

    place();

    SetTimer(spot.game as HWND, ANIMATION_TIMER, 10, Some(animate));

    penguin::set_visible(false);
}

pub unsafe fn close() {
    let closed = DIAL.lock().unwrap().take();

    if closed.is_some() {
        penguin::set_visible(true);
    }
}

pub fn find_button(point: POINT) -> Option<usize> {
    let guard = DIAL.lock().unwrap();
    let dial = guard.as_ref()?;

    let radius = BUTTON_RADIUS * dial.scale;

    dial.buttons.iter().rposition(|button| {
        let from_x = point.x as f32 + 0.5 - button.center.x;
        let from_y = point.y as f32 + 0.5 - button.center.y;

        let is_on_chip = button.chip.is_some_and(|chip| {
            from_x >= chip.area.left
                && from_x < chip.area.left + chip.area.width
                && from_y >= chip.area.top
                && from_y < chip.area.top + chip.area.height
        });

        button.face.is_some()
            && (is_on_chip || from_x * from_x + from_y * from_y <= radius * radius)
    })
}

pub unsafe fn hover(point: Option<POINT>) -> bool {
    let hovered = point.and_then(find_button);

    let mut guard = DIAL.lock().unwrap();

    let Some(dial) = guard.as_mut() else {
        return false;
    };

    if dial.hovered != hovered {
        for index in [dial.hovered, hovered].into_iter().flatten() {
            if let Some(face) = &dial.buttons[index].face {
                face.picture.set_texture(if hovered == Some(index) {
                    &face.hover_texture
                } else {
                    &face.texture
                });
            }
        }

        dial.hovered = hovered;
    }

    hovered.is_some()
}

pub fn press(button: Option<usize>) {
    if let Some(dial) = DIAL.lock().unwrap().as_mut() {
        dial.pressed = button;
    }
}

pub fn release(point: POINT) -> Option<usize> {
    let released = find_button(point);

    DIAL.lock()
        .unwrap()
        .as_mut()
        .and_then(|dial| dial.pressed.take())
        .filter(|pressed| Some(*pressed) == released)
}

pub unsafe fn pick(index: usize) {
    let tool = DIAL
        .lock()
        .unwrap()
        .as_ref()
        .and_then(|dial| dial.buttons.get(index)?.tool.clone());

    close();

    if let Some(tool) = tool {
        penguin::open_tool(&tool.name, &tool.path);
    }
}
