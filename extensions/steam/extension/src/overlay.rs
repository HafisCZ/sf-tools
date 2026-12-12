use std::ffi::{c_char, CStr, CString};

use windows_sys::Win32::System::LibraryLoader::{GetModuleHandleA, GetProcAddress};

use crate::settings::log;

unsafe fn find(library: &CStr, name: &CStr) -> Option<unsafe extern "system" fn() -> isize> {
    let module = GetModuleHandleA(library.as_ptr() as *const u8);
    if module.is_null() {
        return None;
    }

    GetProcAddress(module, name.as_ptr() as *const u8)
}

unsafe fn ask_overlay(name: &CStr) -> bool {
    let Some(function) = find(c"GameOverlayRenderer64.dll", name) else {
        return false;
    };

    let function: extern "C" fn() -> bool = std::mem::transmute(function);

    function()
}

// Steam has no documented function for this. It stays true for a moment after the overlay closes
pub unsafe fn is_open() -> bool {
    ask_overlay(c"SteamOverlayIsUsingMouse")
}

const STEAM: &CStr = c"steam_api64.dll";

pub unsafe fn open_page(url: &str) -> bool {
    if !ask_overlay(c"IsOverlayEnabled") {
        return false;
    }

    let (Some(get_friends), Some(open), Ok(url)) = (
        find(STEAM, c"SteamAPI_SteamFriends_v017"),
        find(
            STEAM,
            c"SteamAPI_ISteamFriends_ActivateGameOverlayToWebPage",
        ),
        CString::new(url),
    ) else {
        log("Could not find the Steam function that opens a page in the overlay");
        return false;
    };

    let get_friends: extern "C" fn() -> usize = std::mem::transmute(get_friends);
    let open: extern "C" fn(usize, *const c_char, i32) = std::mem::transmute(open);

    let friends = get_friends();
    if friends == 0 {
        return false;
    }

    open(friends, url.as_ptr(), 0);

    true
}
