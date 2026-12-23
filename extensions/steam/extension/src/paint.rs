pub struct Picture {
    pub width: usize,
    pub height: usize,
    pub pixels: Vec<u8>,
}

fn into_rgba(pixels: Vec<u8>, channels: usize) -> Vec<u8> {
    if channels == 4 {
        return pixels;
    }

    pixels
        .chunks(channels)
        .flat_map(|pixel| match channels {
            1 => [pixel[0], pixel[0], pixel[0], 255],
            2 => [pixel[0], pixel[0], pixel[0], pixel[1]],
            _ => [pixel[0], pixel[1], pixel[2], 255],
        })
        .collect()
}

pub fn decode_png(body: &[u8]) -> Option<Picture> {
    let mut decoder = png::Decoder::new(body);

    decoder.set_transformations(png::Transformations::normalize_to_color8());

    let mut reader = decoder.read_info().ok()?;
    let mut pixels = vec![0u8; reader.output_buffer_size()];
    let info = reader.next_frame(&mut pixels).ok()?;

    pixels.truncate(info.buffer_size());

    Some(Picture {
        width: info.width as usize,
        height: info.height as usize,
        pixels: into_rgba(pixels, info.color_type.samples()),
    })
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

impl Area {
    pub fn contains(&self, x: f32, y: f32) -> bool {
        x >= self.left && y >= self.top && x < self.left + self.width && y < self.top + self.height
    }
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

    pub fn rounded_box(&mut self, area: Area, radius: f32, color: Color) {
        self.fill(area, color, |x, y| cover_rounded(&area, radius, x, y));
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

    pub fn corner(&mut self, side: f32, color: Color) {
        let area = Area {
            left: 0.0,
            top: 0.0,
            width: side,
            height: side,
        };

        self.fill(area, color, |x, y| {
            ((x + y - side) / std::f32::consts::SQRT_2 + 0.5).clamp(0.0, 1.0)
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

    // Unity wants the rows from bottom to top and colors that are not multiplied by their opacity
    pub fn to_texture(&self) -> Vec<u8> {
        let mut bytes = Vec::with_capacity(self.pixels.len() * 4);

        for pixel in self.pixels.chunks(self.width).rev().flatten() {
            let alpha = pixel[3].clamp(0.0, 1.0);
            let divisor = alpha.max(f32::MIN_POSITIVE);

            for value in [
                pixel[0] / divisor,
                pixel[1] / divisor,
                pixel[2] / divisor,
                alpha,
            ] {
                bytes.push((value.clamp(0.0, 1.0) * 255.0).round() as u8);
            }
        }

        bytes
    }
}
