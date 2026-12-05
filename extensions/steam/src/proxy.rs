#![allow(non_snake_case, static_mut_refs)]

use windows_sys::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryW};
use windows_sys::Win32::System::SystemInformation::GetSystemDirectoryW;

static mut REAL: [usize; 17] = [0; 17];

// Each export jumps straight into the same function of the system version.dll
macro_rules! proxies {
    ($($index:literal $name:ident),*) => {
        $(
            #[unsafe(naked)]
            #[no_mangle]
            pub unsafe extern "system" fn $name() {
                core::arch::naked_asm!("jmp qword ptr [rip + {table} + {offset}]", table = sym REAL, offset = const $index * 8)
            }
        )*

        const NAMES: [&str; 17] = [$(concat!(stringify!($name), "\0")),*];
    };
}

proxies!(
    0 GetFileVersionInfoA,
    1 GetFileVersionInfoByHandle,
    2 GetFileVersionInfoExA,
    3 GetFileVersionInfoExW,
    4 GetFileVersionInfoSizeA,
    5 GetFileVersionInfoSizeExA,
    6 GetFileVersionInfoSizeExW,
    7 GetFileVersionInfoSizeW,
    8 GetFileVersionInfoW,
    9 VerFindFileA,
    10 VerFindFileW,
    11 VerInstallFileA,
    12 VerInstallFileW,
    13 VerLanguageNameA,
    14 VerLanguageNameW,
    15 VerQueryValueA,
    16 VerQueryValueW
);

pub unsafe fn load() {
    let mut path = [0u16; 300];
    let length = GetSystemDirectoryW(path.as_mut_ptr(), 260) as usize;

    for (index, unit) in "\\version.dll".encode_utf16().enumerate() {
        path[length + index] = unit;
    }

    let real = LoadLibraryW(path.as_ptr());

    for (index, name) in NAMES.iter().enumerate() {
        REAL[index] = std::mem::transmute::<_, usize>(GetProcAddress(real, name.as_ptr()));
    }
}
