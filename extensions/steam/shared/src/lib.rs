#[cfg(windows)]
mod download;

use std::fs;
use std::path::{Path, PathBuf};

#[cfg(windows)]
pub use download::{download, download_with, Response};

pub const EXTENSION_SETTINGS_FILE: &str = "steam.txt";
pub const EXTENSION_LOG_FILE: &str = "steam.log";
pub const LAUNCHER_SETTINGS_FILE: &str = "launcher.txt";

pub fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain(std::iter::once(0)).collect()
}

pub fn data_folder() -> PathBuf {
    PathBuf::from(std::env::var_os("APPDATA").unwrap_or_default()).join("SFTools")
}

pub fn read_values(path: &Path) -> Vec<(String, String)> {
    fs::read_to_string(path)
        .unwrap_or_default()
        .lines()
        .filter_map(|line| line.split_once('='))
        .map(|pair| (pair.0.to_string(), pair.1.to_string()))
        .collect()
}

pub fn write_values(path: &Path, values: &[(&str, String)]) {
    let mut text = String::new();

    for value in values {
        text.push_str(&format!("{}={}\n", value.0, value.1));
    }

    if let Some(folder) = path.parent() {
        let _ = fs::create_dir_all(folder);
    }

    let _ = fs::write(path, text);
}
