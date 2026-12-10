use std::ffi::c_void;
use std::io::Cursor;
use std::ptr::{null, null_mut};
use std::sync::OnceLock;

use serde_json::Value;
use windows_sys::Win32::Networking::WinHttp::{
    WinHttpCloseHandle, WinHttpConnect, WinHttpCrackUrl, WinHttpOpen, WinHttpOpenRequest,
    WinHttpQueryHeaders, WinHttpReadData, WinHttpReceiveResponse, WinHttpSendRequest,
    URL_COMPONENTS, WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY, WINHTTP_FLAG_SECURE,
    WINHTTP_INTERNET_SCHEME_HTTPS, WINHTTP_QUERY_CONTENT_TYPE, WINHTTP_QUERY_FLAG_NUMBER,
    WINHTTP_QUERY_STATUS_CODE,
};

use crate::penguin::wide;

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
    // None when the picture is a kind the mod can't read
    pub picture: Option<Picture>,
}

struct Response {
    status: u32,
    content_type: String,
    body: Vec<u8>,
}

struct Handle(*mut c_void);

impl Drop for Handle {
    fn drop(&mut self) {
        if !self.0.is_null() {
            unsafe { WinHttpCloseHandle(self.0) };
        }
    }
}

unsafe fn read_part(text: *mut u16, length: u32) -> String {
    if text.is_null() {
        return String::new();
    }

    String::from_utf16_lossy(std::slice::from_raw_parts(text, length as usize))
}

// One session for the whole game run, so later clicks reuse its connections
fn get_session() -> *mut c_void {
    static SESSION: OnceLock<usize> = OnceLock::new();

    *SESSION.get_or_init(|| unsafe {
        WinHttpOpen(
            wide("SFTools").as_ptr(),
            WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
            null(),
            null(),
            0,
        ) as usize
    }) as *mut c_void
}

fn download(url: &str) -> Option<Response> {
    unsafe {
        let address = wide(url);
        let mut parts: URL_COMPONENTS = std::mem::zeroed();

        // A length with no text asks for that part as a place in the address
        parts.dwStructSize = std::mem::size_of::<URL_COMPONENTS>() as u32;
        parts.dwHostNameLength = u32::MAX;
        parts.dwUrlPathLength = u32::MAX;
        parts.dwExtraInfoLength = u32::MAX;

        if WinHttpCrackUrl(address.as_ptr(), 0, 0, &mut parts) == 0 {
            return None;
        }

        let host = wide(&read_part(parts.lpszHostName, parts.dwHostNameLength));
        let object = wide(&format!(
            "{}{}",
            read_part(parts.lpszUrlPath, parts.dwUrlPathLength),
            read_part(parts.lpszExtraInfo, parts.dwExtraInfoLength)
        ));

        let connection = Handle(WinHttpConnect(get_session(), host.as_ptr(), parts.nPort, 0));

        let request = Handle(WinHttpOpenRequest(
            connection.0,
            wide("GET").as_ptr(),
            object.as_ptr(),
            null(),
            null(),
            null(),
            if parts.nScheme == WINHTTP_INTERNET_SCHEME_HTTPS {
                WINHTTP_FLAG_SECURE
            } else {
                0
            },
        ));

        if request.0.is_null()
            || WinHttpSendRequest(request.0, null(), 0, null(), 0, 0, 0) == 0
            || WinHttpReceiveResponse(request.0, null_mut()) == 0
        {
            return None;
        }

        let mut status = 0u32;
        let mut status_size = 4u32;

        WinHttpQueryHeaders(
            request.0,
            WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
            null(),
            &mut status as *mut u32 as *mut c_void,
            &mut status_size,
            null_mut(),
        );

        let mut content_type = [0u16; 256];
        let mut content_type_size = (content_type.len() * 2) as u32;

        let has_content_type = WinHttpQueryHeaders(
            request.0,
            WINHTTP_QUERY_CONTENT_TYPE,
            null(),
            content_type.as_mut_ptr() as *mut c_void,
            &mut content_type_size,
            null_mut(),
        ) != 0;

        let mut body = Vec::new();
        let mut chunk = [0u8; 16384];

        loop {
            let mut length = 0u32;

            if WinHttpReadData(
                request.0,
                chunk.as_mut_ptr() as *mut c_void,
                chunk.len() as u32,
                &mut length,
            ) == 0
            {
                return None;
            }

            if length == 0 {
                break;
            }

            body.extend_from_slice(&chunk[..length as usize]);
        }

        Some(Response {
            status,
            content_type: if has_content_type {
                String::from_utf16_lossy(&content_type[..content_type_size as usize / 2])
            } else {
                String::new()
            },
            body,
        })
    }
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
