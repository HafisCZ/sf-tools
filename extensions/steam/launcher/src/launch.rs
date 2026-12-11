use std::ffi::{c_void, OsStr};
use std::os::windows::ffi::OsStrExt;
use std::path::Path;
use std::ptr::{null, null_mut};

use steam_shared::wide;
use windows_sys::Win32::Foundation::{CloseHandle, HANDLE, WAIT_OBJECT_0};
use windows_sys::Win32::System::Diagnostics::Debug::WriteProcessMemory;
use windows_sys::Win32::System::LibraryLoader::{GetModuleHandleW, GetProcAddress};
use windows_sys::Win32::System::Memory::{
    VirtualAllocEx, VirtualFreeEx, MEM_COMMIT, MEM_RELEASE, MEM_RESERVE, PAGE_READWRITE,
};
use windows_sys::Win32::System::Threading::{
    CreateProcessW, CreateRemoteThread, GetExitCodeProcess, GetExitCodeThread, ResumeThread,
    WaitForSingleObject, CREATE_SUSPENDED, CREATE_UNICODE_ENVIRONMENT, PROCESS_INFORMATION,
    STARTUPINFOW,
};

use crate::steam::{APP_ID, GAME_FILE};

pub struct Started {
    pub process: HANDLE,
    pub is_extension_loaded: bool,
}

fn to_wide(text: &OsStr) -> Vec<u16> {
    text.encode_wide().collect()
}

// Steam passes these to the games it starts, the game's Steam login needs them
fn build_environment() -> Vec<u16> {
    let mut entries: Vec<Vec<u16>> = std::env::vars_os()
        .filter(|variable| {
            let name = variable.0.to_string_lossy();

            !name.eq_ignore_ascii_case("SteamAppId") && !name.eq_ignore_ascii_case("SteamGameId")
        })
        .map(|variable| {
            let mut entry = to_wide(&variable.0);

            entry.push('=' as u16);
            entry.extend(to_wide(&variable.1));
            entry
        })
        .collect();

    for name in ["SteamAppId", "SteamGameId"] {
        entries.push(format!("{name}={APP_ID}").encode_utf16().collect());
    }

    // Windows wants the block sorted by name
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

    // Kernel32 sits at the same address in every process of this Windows session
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

            // The low half of the module address, never 0 for a loaded file
            is_loaded = code != 0;
        }
    }

    VirtualFreeEx(process, remote, 0, MEM_RELEASE);

    is_loaded
}

// Starts the game held at its first line, loads the extension, then lets it run
pub fn start(game: &Path, library: Option<&Path>) -> Option<Started> {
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

        let is_extension_loaded =
            library.is_some_and(|library| load_library(info.hProcess, library));

        ResumeThread(info.hThread);
        CloseHandle(info.hThread);

        Some(Started {
            process: info.hProcess,
            is_extension_loaded,
        })
    }
}

// True when the game closes with an error within its first minute
pub fn did_crash_early(process: HANDLE) -> bool {
    unsafe {
        let has_closed = WaitForSingleObject(process, 60_000) == WAIT_OBJECT_0;
        let mut code = 0u32;

        GetExitCodeProcess(process, &mut code);
        CloseHandle(process);

        has_closed && code != 0
    }
}
