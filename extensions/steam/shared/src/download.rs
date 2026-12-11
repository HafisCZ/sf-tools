use std::ffi::c_void;
use std::ptr::{null, null_mut};
use std::sync::OnceLock;

use windows_sys::Win32::Networking::WinHttp::{
    WinHttpCloseHandle, WinHttpConnect, WinHttpCrackUrl, WinHttpOpen, WinHttpOpenRequest,
    WinHttpQueryHeaders, WinHttpReadData, WinHttpReceiveResponse, WinHttpSendRequest,
    WinHttpSetTimeouts, URL_COMPONENTS, WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY, WINHTTP_FLAG_SECURE,
    WINHTTP_INTERNET_SCHEME_HTTPS, WINHTTP_QUERY_CONTENT_LENGTH, WINHTTP_QUERY_CONTENT_TYPE,
    WINHTTP_QUERY_FLAG_NUMBER, WINHTTP_QUERY_STATUS_CODE,
};

use crate::wide;

pub struct Response {
    pub status: u32,
    pub content_type: String,
    pub body: Vec<u8>,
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

// One session for the whole run, so later downloads reuse its connections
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

unsafe fn query_number(request: *mut c_void, header: u32) -> Option<u32> {
    let mut value = 0u32;
    let mut size = 4u32;

    let is_read = WinHttpQueryHeaders(
        request,
        header | WINHTTP_QUERY_FLAG_NUMBER,
        null(),
        &mut value as *mut u32 as *mut c_void,
        &mut size,
        null_mut(),
    ) != 0;

    is_read.then_some(value)
}

pub fn download(url: &str) -> Option<Response> {
    download_with(url, None, &mut |_, _| {})
}

// Progress gets the bytes read so far and the size the server announced
pub fn download_with(
    url: &str,
    timeout_ms: Option<i32>,
    on_progress: &mut dyn FnMut(usize, Option<usize>),
) -> Option<Response> {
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

        if request.0.is_null() {
            return None;
        }

        if let Some(timeout) = timeout_ms {
            WinHttpSetTimeouts(request.0, timeout, timeout, timeout, timeout);
        }

        if WinHttpSendRequest(request.0, null(), 0, null(), 0, 0, 0) == 0
            || WinHttpReceiveResponse(request.0, null_mut()) == 0
        {
            return None;
        }

        let status = query_number(request.0, WINHTTP_QUERY_STATUS_CODE).unwrap_or(0);
        let total =
            query_number(request.0, WINHTTP_QUERY_CONTENT_LENGTH).map(|total| total as usize);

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

            on_progress(body.len(), total);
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
