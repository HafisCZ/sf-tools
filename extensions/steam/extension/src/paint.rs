use std::f32::consts::SQRT_2;
use std::ptr::{null, null_mut};

use ab_glyph::{point, Font, FontRef, Glyph, PxScale, ScaleFont};
use windows_sys::Win32::Foundation::{HWND, POINT, SIZE};
use windows_sys::Win32::Graphics::Gdi::{
    CreateCompatibleDC, CreateDIBSection, DeleteDC, DeleteObject, GetDC, ReleaseDC, SelectObject,
    AC_SRC_ALPHA, AC_SRC_OVER, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, BLENDFUNCTION, DIB_RGB_COLORS,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{UpdateLayeredWindow, ULW_ALPHA};

use crate::tools::Picture;

pub unsafe fn present(
    window: HWND,
    position: Option<POINT>,
    size: SIZE,
    pixels: &[u8],
    opacity: u8,
) {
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
        SourceConstantAlpha: opacity,
        AlphaFormat: AC_SRC_ALPHA as u8,
    };

    UpdateLayeredWindow(
        window,
        screen,
        position
            .as_ref()
            .map_or(null(), |position| position as *const POINT),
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

#[derive(Clone, Copy)]
pub struct Color {
    red: f32,
    green: f32,
    blue: f32,
    alpha: f32,
}

pub const fn rgb(red: u8, green: u8, blue: u8, alpha: f32) -> Color {
    Color {
        red: red as f32 / 255.0,
        green: green as f32 / 255.0,
        blue: blue as f32 / 255.0,
        alpha,
    }
}

#[derive(Clone, Copy, Default)]
pub struct Point {
    pub x: f32,
    pub y: f32,
}

#[derive(Clone, Copy)]
pub struct Area {
    pub left: f32,
    pub top: f32,
    pub width: f32,
    pub height: f32,
}

fn cover_circle(center: Point, radius: f32, x: f32, y: f32) -> f32 {
    let distance = ((x - center.x).powi(2) + (y - center.y).powi(2)).sqrt();

    (radius - distance + 0.5).clamp(0.0, 1.0)
}

fn cover_rounded(area: &Area, radius: f32, x: f32, y: f32) -> f32 {
    let half_width = area.width / 2.0;
    let half_height = area.height / 2.0;

    let from_x = (x - area.left - half_width).abs() - (half_width - radius);
    let from_y = (y - area.top - half_height).abs() - (half_height - radius);

    let outside = (from_x.max(0.0).powi(2) + from_y.max(0.0).powi(2)).sqrt();
    let distance = outside + from_x.max(from_y).min(0.0) - radius;

    (0.5 - distance).clamp(0.0, 1.0)
}

fn get_line_distance(line: &[Point; 2], x: f32, y: f32) -> f32 {
    let width = line[1].x - line[0].x;
    let height = line[1].y - line[0].y;

    let along = (((x - line[0].x) * width + (y - line[0].y) * height)
        / (width * width + height * height))
        .clamp(0.0, 1.0);

    ((x - line[0].x - along * width).powi(2) + (y - line[0].y - along * height).powi(2)).sqrt()
}

fn erf(value: f32) -> f32 {
    let t = 1.0 / (1.0 + 0.3275911 * value.abs());
    let polynomial =
        ((((1.0614054 * t - 1.4531521) * t + 1.4214138) * t - 0.28449672) * t + 0.2548296) * t;

    (1.0 - polynomial * (-value * value).exp()).copysign(value)
}

const FONT: &[u8] = include_bytes!("../res/Lato-Bold.ttf");

fn get_font() -> FontRef<'static> {
    FontRef::try_from_slice(FONT).unwrap()
}

fn get_scale(font: &FontRef, size: f32) -> PxScale {
    PxScale::from(size * font.height_unscaled() / font.units_per_em().unwrap_or(1000.0))
}

struct TextLine {
    glyphs: Vec<Glyph>,
    width: f32,
}

fn layout_text(font: &FontRef, text: &str, size: f32, left: f32, baseline: f32) -> TextLine {
    let scale = get_scale(font, size);
    let scaled = font.as_scaled(scale);

    let mut glyphs = Vec::new();
    let mut caret = left;
    let mut previous = None;

    for character in text.chars() {
        let id = scaled.glyph_id(character);

        if let Some(previous) = previous {
            caret += scaled.kern(previous, id);
        }

        glyphs.push(id.with_scale_and_position(scale, point(caret, baseline)));

        caret += scaled.h_advance(id);
        previous = Some(id);
    }

    TextLine {
        glyphs,
        width: caret - left,
    }
}

pub fn measure_text(text: &str, size: f32) -> f32 {
    layout_text(&get_font(), text, size, 0.0, 0.0).width
}

pub fn get_baseline(size: f32, line_height: f32) -> f32 {
    let font = get_font();
    let scaled = font.as_scaled(get_scale(&font, size));

    let ascent = scaled.ascent().round();
    let descent = (-scaled.descent()).round();

    (line_height - ascent - descent) / 2.0 + ascent
}

#[derive(Default)]
pub struct Canvas {
    pub width: usize,
    pub height: usize,
    pixels: Vec<[f32; 4]>,
}

impl Canvas {
    pub fn new(width: usize, height: usize) -> Self {
        Canvas {
            width,
            height,
            pixels: vec![[0.0; 4]; width * height],
        }
    }

    fn get(&self, x: i64, y: i64) -> [f32; 4] {
        if x < 0 || y < 0 || x >= self.width as i64 || y >= self.height as i64 {
            return [0.0; 4];
        }

        self.pixels[y as usize * self.width + x as usize]
    }

    fn put(&mut self, x: i64, y: i64, color: [f32; 4]) {
        if x < 0 || y < 0 || x >= self.width as i64 || y >= self.height as i64 {
            return;
        }

        let pixel = &mut self.pixels[y as usize * self.width + x as usize];
        let rest = 1.0 - color[3];

        for channel in 0..4 {
            pixel[channel] = color[channel] + pixel[channel] * rest;
        }
    }

    fn blend(&mut self, x: i64, y: i64, color: Color, coverage: f32) {
        let alpha = color.alpha * coverage.clamp(0.0, 1.0);

        if alpha > 0.0 {
            self.put(
                x,
                y,
                [
                    color.red * alpha,
                    color.green * alpha,
                    color.blue * alpha,
                    alpha,
                ],
            );
        }
    }

    fn fill(&mut self, area: Area, color: Color, shape: impl Fn(f32, f32) -> f32) {
        for y in area.top.floor() as i64..(area.top + area.height).ceil() as i64 {
            for x in area.left.floor() as i64..(area.left + area.width).ceil() as i64 {
                self.blend(x, y, color, shape(x as f32 + 0.5, y as f32 + 0.5));
            }
        }
    }

    pub fn circle(&mut self, center: Point, radius: f32, color: Color) {
        let area = Area {
            left: center.x - radius - 1.0,
            top: center.y - radius - 1.0,
            width: radius * 2.0 + 2.0,
            height: radius * 2.0 + 2.0,
        };

        self.fill(area, color, |x, y| cover_circle(center, radius, x, y));
    }

    pub fn circle_border(&mut self, center: Point, radius: f32, width: f32, color: Color) {
        let area = Area {
            left: center.x - radius - 1.0,
            top: center.y - radius - 1.0,
            width: radius * 2.0 + 2.0,
            height: radius * 2.0 + 2.0,
        };

        self.fill(area, color, |x, y| {
            cover_circle(center, radius, x, y) - cover_circle(center, radius - width, x, y)
        });
    }

    pub fn circle_shadow(
        &mut self,
        center: Point,
        radius: f32,
        offset: f32,
        blur: f32,
        color: Color,
    ) {
        let deviation = blur / 2.0;
        let reach = radius + deviation * 3.0;

        let shadow = Point {
            x: center.x,
            y: center.y + offset,
        };

        let area = Area {
            left: shadow.x - reach,
            top: shadow.y - reach,
            width: reach * 2.0,
            height: reach * 2.0,
        };

        self.fill(area, color, |x, y| {
            let distance = ((x - shadow.x).powi(2) + (y - shadow.y).powi(2)).sqrt() - radius;

            0.5 * (1.0 - erf(distance / (deviation * SQRT_2)))
                * (1.0 - cover_circle(center, radius, x, y))
        });
    }

    pub fn rounded_box(&mut self, area: Area, radius: f32, color: Color) {
        self.fill(area, color, |x, y| cover_rounded(&area, radius, x, y));
    }

    pub fn rounded_border(&mut self, area: Area, radius: f32, width: f32, color: Color) {
        let inner = Area {
            left: area.left + width,
            top: area.top + width,
            width: area.width - width * 2.0,
            height: area.height - width * 2.0,
        };

        self.fill(area, color, |x, y| {
            cover_rounded(&area, radius, x, y)
                - cover_rounded(&inner, (radius - width).max(0.0), x, y)
        });
    }

    pub fn lines(&mut self, lines: &[[Point; 2]], width: f32, color: Color) {
        let points = lines.iter().flatten();

        let left = points.clone().map(|point| point.x).fold(f32::MAX, f32::min);
        let top = points.clone().map(|point| point.y).fold(f32::MAX, f32::min);
        let right = points.clone().map(|point| point.x).fold(f32::MIN, f32::max);
        let bottom = points.map(|point| point.y).fold(f32::MIN, f32::max);

        let area = Area {
            left: left - width,
            top: top - width,
            width: right - left + width * 2.0,
            height: bottom - top + width * 2.0,
        };

        self.fill(area, color, |x, y| {
            lines
                .iter()
                .map(|line| (width / 2.0 - get_line_distance(line, x, y) + 0.5).clamp(0.0, 1.0))
                .fold(0.0, f32::max)
        });
    }

    pub fn picture(&mut self, picture: &Picture, left: i64, top: i64, width: usize, height: usize) {
        for y in 0..height {
            for x in 0..width {
                let from_x = x * picture.width / width;
                let from_y = y * picture.height / height;
                let to_x = ((x + 1) * picture.width / width).max(from_x + 1);
                let to_y = ((y + 1) * picture.height / height).max(from_y + 1);

                let mut sum = [0.0f32; 4];

                for source_y in from_y..to_y {
                    for source_x in from_x..to_x {
                        let index = (source_y * picture.width + source_x) * 4;
                        let alpha = picture.pixels[index + 3] as f32 / 255.0;

                        sum[0] += picture.pixels[index] as f32 / 255.0 * alpha;
                        sum[1] += picture.pixels[index + 1] as f32 / 255.0 * alpha;
                        sum[2] += picture.pixels[index + 2] as f32 / 255.0 * alpha;
                        sum[3] += alpha;
                    }
                }

                let count = ((to_x - from_x) * (to_y - from_y)) as f32;

                self.put(
                    left + x as i64,
                    top + y as i64,
                    sum.map(|value| value / count),
                );
            }
        }
    }

    pub fn text(&mut self, text: &str, left: f32, baseline: f32, size: f32, color: Color) {
        let font = get_font();

        for glyph in layout_text(&font, text, size, left, baseline).glyphs {
            let Some(outline) = font.outline_glyph(glyph) else {
                continue;
            };

            let bounds = outline.px_bounds();

            outline.draw(|x, y, coverage| {
                self.blend(
                    bounds.min.x as i64 + x as i64,
                    bounds.min.y as i64 + y as i64,
                    color,
                    coverage,
                );
            });
        }
    }

    pub fn draw(&mut self, other: &Canvas, from: Point, to: Point, scale: f32, opacity: f32) {
        let left = to.x - from.x * scale;
        let top = to.y - from.y * scale;
        let right = left + other.width as f32 * scale;
        let bottom = top + other.height as f32 * scale;

        for y in top.floor() as i64..bottom.ceil() as i64 {
            for x in left.floor() as i64..right.ceil() as i64 {
                let source_x = (x as f32 + 0.5 - to.x) / scale + from.x - 0.5;
                let source_y = (y as f32 + 0.5 - to.y) / scale + from.y - 0.5;

                let color = other.sample(source_x, source_y);

                self.put(x, y, color.map(|value| value * opacity));
            }
        }
    }

    fn sample(&self, x: f32, y: f32) -> [f32; 4] {
        let left = x.floor();
        let top = y.floor();
        let right_part = x - left;
        let bottom_part = y - top;

        let corners = [
            self.get(left as i64, top as i64),
            self.get(left as i64 + 1, top as i64),
            self.get(left as i64, top as i64 + 1),
            self.get(left as i64 + 1, top as i64 + 1),
        ];

        let weights = [
            (1.0 - right_part) * (1.0 - bottom_part),
            right_part * (1.0 - bottom_part),
            (1.0 - right_part) * bottom_part,
            right_part * bottom_part,
        ];

        let mut color = [0.0; 4];

        for corner in 0..4 {
            for channel in 0..4 {
                color[channel] += corners[corner][channel] * weights[corner];
            }
        }

        color
    }

    pub fn to_bgra(&self) -> Vec<u8> {
        let mut bytes = Vec::with_capacity(self.pixels.len() * 4);

        for pixel in &self.pixels {
            for channel in [2, 1, 0, 3] {
                bytes.push((pixel[channel].clamp(0.0, 1.0) * 255.0).round() as u8);
            }
        }

        bytes
    }
}
