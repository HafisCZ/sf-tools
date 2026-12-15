use std::ffi::CStr;

use windows_sys::Win32::System::LibraryLoader::{GetModuleHandleA, GetProcAddress};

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
