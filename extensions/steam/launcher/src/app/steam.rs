use std::ffi::c_void;
use std::fs;
use std::path::PathBuf;
use std::ptr::{null, null_mut};
use std::time::{Duration, Instant};

use steam_shared::wide;
use windows_sys::Win32::Foundation::{CloseHandle, INVALID_HANDLE_VALUE};
use windows_sys::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS,
};
use windows_sys::Win32::System::Registry::{
    RegGetValueW, HKEY_CURRENT_USER, RRF_RT_REG_DWORD, RRF_RT_REG_SZ,
};
use windows_sys::Win32::UI::Shell::ShellExecuteW;
use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

use super::vdf;

pub const APP_ID: &str = "438040";
pub const GAME_FILE: &str = "shakesandfidget.exe";

const STEAM_KEY: &str = "Software\\Valve\\Steam";

fn read_text(key: &str, value: &str) -> Option<String> {
    let mut buffer = [0u16; 1024];
    let mut size = (buffer.len() * 2) as u32;

    let status = unsafe {
        RegGetValueW(
            HKEY_CURRENT_USER,
            wide(key).as_ptr(),
            wide(value).as_ptr(),
            RRF_RT_REG_SZ,
            null_mut(),
            buffer.as_mut_ptr() as *mut c_void,
            &mut size,
        )
    };

    // The size is in bytes and includes the closing null
    (status == 0)
        .then(|| String::from_utf16_lossy(&buffer[..(size as usize / 2).saturating_sub(1)]))
}

fn read_number(key: &str, value: &str) -> Option<u32> {
    let mut number = 0u32;
    let mut size = 4u32;

    let status = unsafe {
        RegGetValueW(
            HKEY_CURRENT_USER,
            wide(key).as_ptr(),
            wide(value).as_ptr(),
            RRF_RT_REG_DWORD,
            null_mut(),
            &mut number as *mut u32 as *mut c_void,
            &mut size,
        )
    };

    (status == 0).then_some(number)
}

pub fn is_running(file_name: &str) -> bool {
    unsafe {
        let snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
        if snapshot == INVALID_HANDLE_VALUE {
            return false;
        }

        let mut entry: PROCESSENTRY32W = std::mem::zeroed();
        let mut is_found = false;

        entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;

        let mut has_entry = Process32FirstW(snapshot, &mut entry) != 0;

        while has_entry && !is_found {
            let length = entry
                .szExeFile
                .iter()
                .position(|&unit| unit == 0)
                .unwrap_or(entry.szExeFile.len());

            is_found = String::from_utf16_lossy(&entry.szExeFile[..length])
                .eq_ignore_ascii_case(file_name);

            has_entry = Process32NextW(snapshot, &mut entry) != 0;
        }

        CloseHandle(snapshot);

        is_found
    }
}

fn is_logged_in() -> bool {
    is_running("steam.exe")
        && read_number(&format!("{STEAM_KEY}\\ActiveProcess"), "ActiveUser").unwrap_or(0) != 0
}

pub fn wait_for_steam() -> bool {
    if is_logged_in() {
        return true;
    }

    if !is_running("steam.exe") {
        let Some(steam) = read_text(STEAM_KEY, "SteamExe") else {
            return false;
        };

        unsafe {
            ShellExecuteW(
                null_mut(),
                wide("open").as_ptr(),
                wide(&steam).as_ptr(),
                null(),
                null(),
                SW_SHOWNORMAL,
            );
        }
    }

    let started = Instant::now();

    while started.elapsed() < Duration::from_secs(180) {
        std::thread::sleep(Duration::from_millis(500));

        if is_logged_in() {
            return true;
        }
    }

    false
}

pub fn find_overlay() -> Option<PathBuf> {
    // The registry has the path with forward slashes, loading a library needs backslashes
    let steam = read_text(STEAM_KEY, "SteamPath")?.replace('/', "\\");
    let overlay = PathBuf::from(steam).join("GameOverlayRenderer64.dll");

    overlay.is_file().then_some(overlay)
}

pub fn find_game() -> Option<PathBuf> {
    let steam = read_text(STEAM_KEY, "SteamPath")?;
    let libraries = fs::read_to_string(
        PathBuf::from(steam)
            .join("steamapps")
            .join("libraryfolders.vdf"),
    )
    .ok()?;

    vdf::find_libraries_with_app(&libraries, APP_ID)
        .into_iter()
        .find_map(|library| {
            let apps = PathBuf::from(library).join("steamapps");
            let manifest =
                fs::read_to_string(apps.join(format!("appmanifest_{APP_ID}.acf"))).ok()?;
            let game = apps.join("common").join(vdf::read_install_dir(&manifest)?);

            game.join(GAME_FILE).is_file().then_some(game)
        })
}
