use std::ffi::{c_void, OsStr};
use std::os::windows::ffi::OsStrExt;
use std::path::Path;
use std::ptr::{null, null_mut};

use steam_shared::wide;
use windows_sys::Win32::Foundation::{CloseHandle, HANDLE};
use windows_sys::Win32::System::Diagnostics::Debug::WriteProcessMemory;
use windows_sys::Win32::System::LibraryLoader::{GetModuleHandleW, GetProcAddress};
use windows_sys::Win32::System::Memory::{
    VirtualAllocEx, VirtualFreeEx, MEM_COMMIT, MEM_RELEASE, MEM_RESERVE, PAGE_READWRITE,
};
use windows_sys::Win32::System::Threading::{
    CreateProcessW, CreateRemoteThread, GetExitCodeThread, ResumeThread, WaitForSingleObject,
    CREATE_SUSPENDED, CREATE_UNICODE_ENVIRONMENT, PROCESS_INFORMATION, STARTUPINFOW,
};

use super::steam::{APP_ID, GAME_FILE};

fn to_wide(text: &OsStr) -> Vec<u16> {
    text.encode_wide().collect()
}

// Set like Steam sets them. The game's Steam login needs the first two, the overlay reads the last two
const STEAM_VARIABLES: [&str; 3] = ["SteamAppId", "SteamGameId", "SteamOverlayGameId"];

fn build_environment() -> Vec<u16> {
    let mut entries: Vec<Vec<u16>> = std::env::vars_os()
        .filter(|variable| {
            let name = variable.0.to_string_lossy();

            !STEAM_VARIABLES
                .iter()
                .any(|steam_name| name.eq_ignore_ascii_case(steam_name))
        })
        .map(|variable| {
            let mut entry = to_wide(&variable.0);

            entry.push('=' as u16);
            entry.extend(to_wide(&variable.1));
            entry
        })
        .collect();

    for name in STEAM_VARIABLES {
        entries.push(format!("{name}={APP_ID}").encode_utf16().collect());
    }

    // Windows expects the environment block sorted by name
    entries.sort_by_key(|entry| String::from_utf16_lossy(entry).to_uppercase());

    let mut block = Vec::new();

    for entry in entries {
        block.extend(entry);
        block.push(0);
    }

    block.push(0);
    block
}

unsafe fn load_library(process: HANDLE, library: &Path) -> bool {
    let path = wide(&library.to_string_lossy());
    let size = path.len() * 2;

    let remote = VirtualAllocEx(
        process,
        null(),
        size,
        MEM_COMMIT | MEM_RESERVE,
        PAGE_READWRITE,
    );
    if remote.is_null() {
        return false;
    }

    let mut written = 0;
    let is_written = WriteProcessMemory(
        process,
        remote,
        path.as_ptr() as *const c_void,
        size,
        &mut written,
    ) != 0;

    // Kernel32 is loaded at the same address in every process, so our address is valid in the game
    let load = GetProcAddress(
        GetModuleHandleW(wide("kernel32.dll").as_ptr()),
        c"LoadLibraryW".as_ptr() as *const u8,
    );

    let mut is_loaded = false;

    if let Some(load) = load.filter(|_| is_written) {
        let start: unsafe extern "system" fn(*mut c_void) -> u32 = std::mem::transmute(load);
        let thread = CreateRemoteThread(process, null(), 0, Some(start), remote, 0, null_mut());

        if !thread.is_null() {
            let mut code = 0u32;

            WaitForSingleObject(thread, 30_000);
            GetExitCodeThread(thread, &mut code);
            CloseHandle(thread);

            // The exit code is the low half of the module address, 0 when loading failed
            is_loaded = code != 0;
        }
    }

    VirtualFreeEx(process, remote, 0, MEM_RELEASE);

    is_loaded
}

// None when the game did not start, otherwise whether the extension was loaded into it
pub fn start(game: &Path, overlay: Option<&Path>, library: &Path) -> Option<bool> {
    unsafe {
        let program = game.join(GAME_FILE);
        let mut command = wide(&format!("\"{}\"", program.display()));
        let environment = build_environment();

        let mut startup: STARTUPINFOW = std::mem::zeroed();
        let mut info: PROCESS_INFORMATION = std::mem::zeroed();

        startup.cb = std::mem::size_of::<STARTUPINFOW>() as u32;

        let is_created = CreateProcessW(
            wide(&program.to_string_lossy()).as_ptr(),
            command.as_mut_ptr(),
            null(),
            null(),
            0,
            CREATE_SUSPENDED | CREATE_UNICODE_ENVIRONMENT,
            environment.as_ptr() as *const c_void,
            wide(&game.to_string_lossy()).as_ptr(),
            &startup,
            &mut info,
        ) != 0;

        if !is_created {
            return None;
        }

        // The overlay only works when it is loaded before the game sets up its graphics
        if let Some(overlay) = overlay {
            load_library(info.hProcess, overlay);
        }

        let is_extension_loaded = load_library(info.hProcess, library);

        ResumeThread(info.hThread);
        CloseHandle(info.hThread);
        CloseHandle(info.hProcess);

        Some(is_extension_loaded)
    }
}
