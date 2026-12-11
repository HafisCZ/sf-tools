use std::io::Cursor;

use serde_json::Value;
use steam_shared::download;

#[derive(Clone)]
pub struct Picture {
    pub width: usize,
    pub height: usize,
    // Red, green, blue and alpha bytes, row by row
    pub pixels: Vec<u8>,
}

#[derive(Clone)]
pub struct Tool {
    pub name: String,
    // Page on the site, like /dungeons.html
    pub path: String,
    // None when the picture is a kind the extension can't read
    pub picture: Option<Picture>,
}

// Path and query of a link on the site, None when it leads off the site
fn resolve(origin: &str, link: &str) -> Option<String> {
    // Spaces and quotes would break the address handed to the browser
    if link
        .chars()
        .any(|character| !character.is_ascii_graphic() || "\"<>\\^`{|}".contains(character))
    {
        return None;
    }

    let link = link.split('#').next().unwrap_or_default();
    let scheme = origin.split("://").next().unwrap_or_default();

    let address = if link.starts_with("//") {
        format!("{scheme}:{link}")
    } else if link
        .split(['/', '?'])
        .next()
        .unwrap_or_default()
        .contains(':')
    {
        link.to_string()
    } else if link.starts_with('/') {
        format!("{origin}{link}")
    } else {
        format!("{origin}/{link}")
    };

    let start = address.find("://")? + 3;
    let end = address[start..]
        .find(['/', '?'])
        .map_or(address.len(), |index| start + index);

    if !address[..end].eq_ignore_ascii_case(origin) {
        return None;
    }

    let path = &address[end..];

    Some(if path.starts_with('/') {
        path.to_string()
    } else {
        format!("/{path}")
    })
}

// Gray, gray with alpha and RGB pixels as RGBA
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

fn decode_png(body: &[u8]) -> Option<Picture> {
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

fn decode_webp(body: &[u8]) -> Option<Picture> {
    let mut decoder = image_webp::WebPDecoder::new(Cursor::new(body)).ok()?;
    let size = decoder.dimensions();
    let mut pixels = vec![0u8; decoder.output_buffer_size()?];

    decoder.read_image(&mut pixels).ok()?;

    Some(Picture {
        width: size.0 as usize,
        height: size.1 as usize,
        pixels: into_rgba(pixels, if decoder.has_alpha() { 4 } else { 3 }),
    })
}

struct Link {
    name: String,
    path: String,
    picture: String,
}

fn read_link(origin: &str, entry: &Value) -> Option<Link> {
    let name = entry.get("name")?.as_str()?;
    let href = entry.get("href")?.as_str()?;
    let icon = entry.get("icon")?.as_str()?;

    let page = resolve(origin, href)?;

    Some(Link {
        name: name.to_string(),
        path: page.split('?').next().unwrap_or_default().to_string(),
        picture: resolve(origin, icon)?,
    })
}

// Err when a picture can't be downloaded at all, that fails the whole list like in the browser
fn read_tool(origin: &str, entry: &Value) -> Result<Option<Tool>, ()> {
    let Some(link) = read_link(origin, entry) else {
        return Ok(None);
    };

    let response = download(&format!("{origin}{}", link.picture)).ok_or(())?;
    if !(200..300).contains(&response.status)
        || !response
            .content_type
            .to_ascii_lowercase()
            .starts_with("image/")
    {
        return Ok(None);
    }

    let picture = if response.body.starts_with(b"\x89PNG") {
        decode_png(&response.body)
    } else {
        decode_webp(&response.body)
    };

    Ok(Some(Tool {
        name: link.name,
        path: link.path,
        picture,
    }))
}

// The list the site gives in extension.json, None when it can't be read
pub fn read_tools(origin: &str) -> Option<Vec<Tool>> {
    let response = download(&format!("{origin}/extension.json"))?;
    if !(200..300).contains(&response.status) {
        return None;
    }

    let file: Value = serde_json::from_slice(&response.body).ok()?;
    let entries = file.get("tools")?.as_array()?;

    let results: Vec<Result<Option<Tool>, ()>> = std::thread::scope(|scope| {
        let readers: Vec<_> = entries
            .iter()
            .map(|entry| scope.spawn(move || read_tool(origin, entry)))
            .collect();

        readers
            .into_iter()
            .map(|reader| reader.join().unwrap_or(Err(())))
            .collect()
    });

    let mut tools = Vec::new();

    for result in results {
        if let Some(tool) = result.ok()? {
            tools.push(tool);
        }
    }

    Some(tools)
}
