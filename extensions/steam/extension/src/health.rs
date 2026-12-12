use std::ffi::CStr;
use std::ptr::null_mut;
use std::sync::atomic::{AtomicBool, Ordering};

use libudis86_sys::{ud_disassemble, ud_init, ud_set_input_buffer, ud_set_mode, ud_type};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    MessageBoxW, MB_ICONWARNING, MB_OK, MB_SETFOREGROUND, MB_TOPMOST,
};

use steam_shared::wide;

use crate::hook::export;
use crate::settings::log;

static HAS_FAILED: AtomicBool = AtomicBool::new(false);

pub fn fail(reason: &str) {
    log(reason);

    if HAS_FAILED.swap(true, Ordering::SeqCst) {
        return;
    }

    let text = format!(
        "The SFTools extension could not start, most likely because of a game update. The game keeps running without it.\n\nLook for an update of Shakes & Fidget (SFTools) in the Microsoft Store.\n\nReason: {reason}"
    );

    // On its own thread, the game would stop until the message is closed
    std::thread::spawn(move || unsafe {
        MessageBoxW(
            null_mut(),
            wide(&text).as_ptr(),
            wide("SFTools").as_ptr(),
            MB_OK | MB_ICONWARNING | MB_SETFOREGROUND | MB_TOPMOST,
        )
    });
}

// Every engine function the extension calls. Calling a missing one crashes the game
const FUNCTIONS: [&CStr; 23] = [
    c"il2cpp_array_new",
    c"il2cpp_array_object_header_size",
    c"il2cpp_assembly_get_image",
    c"il2cpp_class_from_name",
    c"il2cpp_class_get_method_from_name",
    c"il2cpp_class_get_type",
    c"il2cpp_domain_assembly_open",
    c"il2cpp_domain_get",
    c"il2cpp_domain_get_assemblies",
    c"il2cpp_format_exception",
    c"il2cpp_gchandle_free",
    c"il2cpp_gchandle_new",
    c"il2cpp_image_get_name",
    c"il2cpp_init",
    c"il2cpp_object_new",
    c"il2cpp_object_unbox",
    c"il2cpp_resolve_icall",
    c"il2cpp_runtime_class_init",
    c"il2cpp_runtime_invoke",
    c"il2cpp_shutdown",
    c"il2cpp_string_new",
    c"il2cpp_thread_attach",
    c"il2cpp_type_get_object",
];

pub unsafe fn has_functions() -> bool {
    let missing: Vec<_> = FUNCTIONS
        .iter()
        .filter(|name| export(name) == 0)
        .map(|name| name.to_string_lossy())
        .collect();

    if !missing.is_empty() {
        fail(&format!("Could not find {}", missing.join(", ")));
    }

    missing.is_empty()
}

// A hook moves the first 5 bytes of a function. The hook library breaks instructions that have
// both an address and a fixed number in them
unsafe fn is_movable(function: usize) -> bool {
    let mut decoder = std::mem::zeroed();

    ud_init(&mut decoder);
    ud_set_mode(&mut decoder, 64);
    ud_set_input_buffer(&mut decoder, function as *const u8, 64);

    let mut length = 0;

    while length < 5 {
        let size = ud_disassemble(&mut decoder);
        if size == 0 {
            return false;
        }

        let has_address = decoder.operand.iter().any(|operand| {
            operand.otype == ud_type::UD_OP_MEM && operand.base == ud_type::UD_R_RIP
        });
        let has_number = decoder
            .operand
            .iter()
            .any(|operand| operand.otype == ud_type::UD_OP_IMM);

        if has_address && has_number {
            return false;
        }

        length += size;
    }

    true
}

pub unsafe fn can_hook(function: usize, name: &str) -> bool {
    let is_safe = is_movable(function);

    if !is_safe {
        fail(&format!("Could not safely hook {name}"));
    }

    is_safe
}
