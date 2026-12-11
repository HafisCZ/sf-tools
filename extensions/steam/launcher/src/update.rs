use std::fs;
use std::io;
use std::path::Path;

use steam_shared::download_with;

use crate::dialog::Progress;
use crate::release::{self, Release, EXTENSION_FILE, LAUNCHER_FILE};
use crate::release_url;

pub const RELEASE_FILE: &str = "release.json";
pub const PREVIOUS_EXTENSION_FILE: &str = "sftools.previous.dll";
pub const OLD_LAUNCHER_FILE: &str = "sftools.old.exe";

pub struct Fetched {
    pub release: Release,
    pub bytes: Vec<u8>,
}

pub struct DownloadedFile {
    pub name: &'static str,
    pub bytes: Vec<u8>,
}

pub struct Downloaded {
    pub fetched: Fetched,
    pub files: Vec<DownloadedFile>,
}

// None when the release can't be reached or read
pub fn fetch_release(timeout_ms: Option<i32>) -> Option<Fetched> {
    let list = download_with(
        &format!("{}/{RELEASE_FILE}", release_url()),
        timeout_ms,
        &mut |_, _| {},
    )?;
    if list.status != 200 {
        return None;
    }

    Some(Fetched {
        release: release::parse(&list.body)?,
        bytes: list.body,
    })
}

pub fn read_installed(folder: &Path) -> Option<Release> {
    release::parse(&fs::read(folder.join(RELEASE_FILE)).ok()?)
}

// Files of the release that differ from the ones in the folder
pub fn find_changed(release: &Release, folder: &Path) -> Vec<&'static str> {
    release
        .files
        .iter()
        .filter(|file| {
            fs::read(folder.join(file.name))
                .map_or(true, |bytes| !release::is_file_valid(file, &bytes))
        })
        .map(|file| file.name)
        .collect()
}

pub fn download_files(
    fetched: Fetched,
    names: &[&'static str],
    progress: &Progress,
) -> Option<Downloaded> {
    let total: u64 = names
        .iter()
        .filter_map(|name| fetched.release.file(name))
        .map(|file| file.size)
        .sum();

    let mut files = Vec::new();
    let mut done = 0u64;

    for name in names {
        let file = fetched.release.file(name)?;

        let response = download_with(
            &format!("{}/{name}", release_url()),
            None,
            &mut |read, _| progress.set(done + read as u64, total),
        )?;

        if response.status != 200 || !release::is_file_valid(file, &response.body) {
            return None;
        }

        done += file.size;

        files.push(DownloadedFile {
            name,
            bytes: response.body,
        });
    }

    Some(Downloaded { fetched, files })
}

// The replaced extension stays as the previous one, the running launcher is moved aside
pub fn write_files(folder: &Path, downloaded: &Downloaded) -> io::Result<()> {
    fs::create_dir_all(folder)?;

    for file in &downloaded.files {
        let path = folder.join(file.name);
        let aside = match file.name {
            EXTENSION_FILE => folder.join(PREVIOUS_EXTENSION_FILE),
            _ => folder.join(OLD_LAUNCHER_FILE),
        };

        let is_moved = path.is_file();

        if is_moved {
            let _ = fs::remove_file(&aside);

            fs::rename(&path, &aside)?;
        }

        // Puts the old file back, a failed update must not leave nothing to start
        if let Err(error) = fs::write(&path, &file.bytes) {
            if is_moved {
                let _ = fs::rename(&aside, &path);
            }

            return Err(error);
        }
    }

    fs::write(folder.join(RELEASE_FILE), &downloaded.fetched.bytes)
}

pub fn has_new_launcher(downloaded: &Downloaded) -> bool {
    downloaded
        .files
        .iter()
        .any(|file| file.name == LAUNCHER_FILE)
}
