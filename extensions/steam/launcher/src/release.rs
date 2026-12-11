// What each Steam release carries in release.json
use serde_json::Value;
use sha2::{Digest, Sha256};

// Only these files are ever downloaded, whatever else the list names
pub const EXTENSION_FILE: &str = "sftools.dll";
pub const LAUNCHER_FILE: &str = "sftools.exe";

pub struct ReleaseFile {
    pub name: &'static str,
    pub sha256: String,
    pub size: u64,
}

pub struct Release {
    pub version: String,
    pub files: Vec<ReleaseFile>,
}

impl Release {
    pub fn file(&self, name: &str) -> Option<&ReleaseFile> {
        self.files.iter().find(|file| file.name == name)
    }
}

pub fn parse(bytes: &[u8]) -> Option<Release> {
    let file: Value = serde_json::from_slice(bytes).ok()?;
    let version = file.get("version")?.as_str()?.to_string();
    let listed = file.get("files")?.as_object()?;

    let mut files = Vec::new();

    for name in [EXTENSION_FILE, LAUNCHER_FILE] {
        let entry = listed.get(name)?;

        files.push(ReleaseFile {
            name,
            sha256: entry.get("sha256")?.as_str()?.to_ascii_lowercase(),
            size: entry.get("size")?.as_u64()?,
        });
    }

    Some(Release { version, files })
}

fn read_numbers(version: &str) -> Vec<u64> {
    version
        .split('.')
        .map(|part| part.parse().unwrap_or(0))
        .collect()
}

pub fn is_newer(candidate: &str, current: &str) -> bool {
    let candidate = read_numbers(candidate);
    let current = read_numbers(current);

    for index in 0..candidate.len().max(current.len()) {
        let left = candidate.get(index).copied().unwrap_or(0);
        let right = current.get(index).copied().unwrap_or(0);

        if left != right {
            return left > right;
        }
    }

    false
}

pub fn sha256_hex(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

pub fn is_file_valid(file: &ReleaseFile, bytes: &[u8]) -> bool {
    bytes.len() as u64 == file.size && sha256_hex(bytes) == file.sha256
}
