#[cfg(windows)]
mod download;

#[cfg(windows)]
pub use download::{download, download_with, Response};

// Null ended UTF-16, as the Windows functions take text
pub fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain(std::iter::once(0)).collect()
}
