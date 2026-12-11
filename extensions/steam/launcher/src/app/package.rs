use std::path::PathBuf;
use std::ptr::null_mut;

use windows_sys::Win32::Foundation::{APPMODEL_ERROR_NO_PACKAGE, ERROR_SUCCESS};
use windows_sys::Win32::Storage::Packaging::Appx::{
    GetCurrentPackageFamilyName, GetCurrentPackageFullName,
};

pub fn is_packaged() -> bool {
    let mut length = 0u32;

    unsafe { GetCurrentPackageFullName(&mut length, null_mut()) != APPMODEL_ERROR_NO_PACKAGE }
}

// The package's own data folder. Unlike the rest of AppData it is a real folder other programs can read
pub fn storage_folder() -> Option<PathBuf> {
    let mut name = [0u16; 256];
    let mut length = name.len() as u32;

    let status = unsafe { GetCurrentPackageFamilyName(&mut length, name.as_mut_ptr()) };
    if status != ERROR_SUCCESS {
        return None;
    }

    let family = String::from_utf16_lossy(&name[..(length as usize).saturating_sub(1)]);

    Some(
        PathBuf::from(std::env::var_os("LOCALAPPDATA")?)
            .join("Packages")
            .join(family)
            .join("LocalState"),
    )
}
