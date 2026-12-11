use std::collections::HashMap;
use std::ffi::{c_char, CStr};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use retour::RawDetour;
use windows_sys::Win32::System::LibraryLoader::{GetModuleHandleA, GetProcAddress};

use crate::game::Game;
use crate::server;
use crate::settings::{self, log};

static GAME_CODE: AtomicUsize = AtomicUsize::new(0);
static IS_READY: AtomicBool = AtomicBool::new(false);

static INIT: AtomicUsize = AtomicUsize::new(0);
static SEND: AtomicUsize = AtomicUsize::new(0);
static GET_TEXT: AtomicUsize = AtomicUsize::new(0);
static GET_URL: AtomicUsize = AtomicUsize::new(0);
static GET_HANDLER: AtomicUsize = AtomicUsize::new(0);

// Download handlers of game requests that have not been read yet, with the request address
static PENDING: Mutex<Option<HashMap<usize, String>>> = Mutex::new(None);

static GAME: Mutex<Option<Game>> = Mutex::new(None);

unsafe fn export(name: &CStr) -> usize {
    std::mem::transmute(GetProcAddress(
        GAME_CODE.load(Ordering::SeqCst) as _,
        name.as_ptr() as *const u8,
    ))
}

unsafe fn detour(target: usize, hook: usize, slot: &AtomicUsize, name: &str) {
    match RawDetour::new(target as *const (), hook as *const ()) {
        Ok(detour) => {
            slot.store(detour.trampoline() as *const () as usize, Ordering::SeqCst);

            if let Err(error) = detour.enable() {
                log(&format!("Could not enable the {name} hook: {error}"));
            }

            // The hook stays for the whole life of the game
            std::mem::forget(detour);
        }
        Err(error) => log(&format!("Could not hook {name}: {error}")),
    }
}

// False when this process never loads the game code
pub fn install() -> bool {
    unsafe {
        let mut waited = 0;

        while GetModuleHandleA(c"GameAssembly.dll".as_ptr() as *const u8).is_null() {
            std::thread::sleep(Duration::from_millis(1));

            waited += 1;

            if waited > 60000 {
                return false;
            }
        }

        GAME_CODE.store(
            GetModuleHandleA(c"GameAssembly.dll".as_ptr() as *const u8) as usize,
            Ordering::SeqCst,
        );

        detour(
            export(c"il2cpp_init"),
            init_hook as *const () as usize,
            &INIT,
            "il2cpp_init",
        );

        // In case the game started its code before the hook was in place
        std::thread::spawn(|| {
            std::thread::sleep(Duration::from_secs(20));

            if !IS_READY.load(Ordering::SeqCst) {
                let domain_get: extern "C" fn() -> usize =
                    std::mem::transmute(export(c"il2cpp_domain_get"));
                let thread_attach: extern "C" fn(usize) -> usize =
                    std::mem::transmute(export(c"il2cpp_thread_attach"));

                thread_attach(domain_get());
                setup();
            }
        });

        true
    }
}

unsafe extern "C" fn init_hook(name: *const c_char) -> i32 {
    let original: extern "C" fn(*const c_char) -> i32 =
        std::mem::transmute(INIT.load(Ordering::SeqCst));
    let result = original(name);

    setup();

    result
}

unsafe fn find_method(image: usize, class: &CStr, name: &CStr) -> usize {
    let class_from_name: extern "C" fn(usize, *const c_char, *const c_char) -> usize =
        std::mem::transmute(export(c"il2cpp_class_from_name"));
    let method_from_name: extern "C" fn(usize, *const c_char, i32) -> usize =
        std::mem::transmute(export(c"il2cpp_class_get_method_from_name"));

    let klass = class_from_name(image, c"UnityEngine.Networking".as_ptr(), class.as_ptr());
    let method = if klass == 0 {
        0
    } else {
        method_from_name(klass, name.as_ptr(), 0)
    };

    // A method starts with the address of its code
    let code = if method == 0 {
        0
    } else {
        *(method as *const usize)
    };

    if code == 0 {
        log(&format!(
            "Could not find {}.{}",
            class.to_string_lossy(),
            name.to_string_lossy()
        ));
    }

    code
}

unsafe fn setup() {
    if IS_READY.swap(true, Ordering::SeqCst) {
        return;
    }

    let domain_get: extern "C" fn() -> usize = std::mem::transmute(export(c"il2cpp_domain_get"));
    let get_assemblies: extern "C" fn(usize, *mut usize) -> *const usize =
        std::mem::transmute(export(c"il2cpp_domain_get_assemblies"));
    let get_image: extern "C" fn(usize) -> usize =
        std::mem::transmute(export(c"il2cpp_assembly_get_image"));
    let image_name: extern "C" fn(usize) -> *const c_char =
        std::mem::transmute(export(c"il2cpp_image_get_name"));

    let mut count = 0usize;
    let assemblies = get_assemblies(domain_get(), &mut count);
    let mut web = 0usize;

    for index in 0..count {
        let image = get_image(*assemblies.add(index));
        let name = image_name(image);

        if !name.is_null()
            && CStr::from_ptr(name)
                .to_string_lossy()
                .contains("UnityWebRequestModule")
        {
            web = image;
        }
    }

    if web == 0 {
        log("Could not find the web request module");
        return;
    }

    let send = find_method(web, c"UnityWebRequest", c"SendWebRequest");
    let get_url = find_method(web, c"UnityWebRequest", c"get_url");
    let get_handler = find_method(web, c"UnityWebRequest", c"get_downloadHandler");
    let get_text = find_method(web, c"DownloadHandler", c"get_text");

    if send == 0 || get_url == 0 || get_handler == 0 || get_text == 0 {
        return;
    }

    GET_URL.store(get_url, Ordering::SeqCst);
    GET_HANDLER.store(get_handler, Ordering::SeqCst);

    detour(
        send,
        send_hook as *const () as usize,
        &SEND,
        "SendWebRequest",
    );
    detour(
        get_text,
        get_text_hook as *const () as usize,
        &GET_TEXT,
        "get_text",
    );

    log("Hooks are in place");
}

// A game string holds its length at 0x10 and UTF-16 text from 0x14
unsafe fn read_string(string: usize) -> String {
    if string == 0 {
        return String::new();
    }

    let length = *((string + 0x10) as *const i32) as usize;

    String::from_utf16_lossy(std::slice::from_raw_parts(
        (string + 0x14) as *const u16,
        length,
    ))
}

// Same addresses as the fetch hook in extensions/browser/src/hook.ts
fn is_game_request(url: &str) -> bool {
    let Some(rest) = url.strip_prefix("https://") else {
        return false;
    };

    let Some((host, path)) = rest.split_once('/') else {
        return false;
    };

    let Some(position) = host.rfind(".sfgame.") else {
        return false;
    };

    let ending = &host[position + 8..];

    position > 0
        && !ending.is_empty()
        && ending
            .chars()
            .all(|character| character.is_ascii_lowercase())
        && (path.starts_with("cmd.php") || path.starts_with("req.php"))
}

unsafe extern "C" fn send_hook(request: usize, method: usize) -> usize {
    let get_url: extern "C" fn(usize, usize) -> usize =
        std::mem::transmute(GET_URL.load(Ordering::SeqCst));
    let get_handler: extern "C" fn(usize, usize) -> usize =
        std::mem::transmute(GET_HANDLER.load(Ordering::SeqCst));

    let url = read_string(get_url(request, 0));
    let handler = get_handler(request, 0);

    if handler != 0 {
        let mut guard = PENDING.lock().unwrap();
        let pending = guard.get_or_insert_with(HashMap::new);

        // Requests that are never read would pile up
        if pending.len() > 256 {
            pending.clear();
        }

        if is_game_request(&url) {
            pending.insert(handler, url);
        } else {
            pending.remove(&handler);
        }
    }

    let original: extern "C" fn(usize, usize) -> usize =
        std::mem::transmute(SEND.load(Ordering::SeqCst));

    original(request, method)
}

unsafe extern "C" fn get_text_hook(handler: usize, method: usize) -> usize {
    let original: extern "C" fn(usize, usize) -> usize =
        std::mem::transmute(GET_TEXT.load(Ordering::SeqCst));
    let result = original(handler, method);

    let url = PENDING
        .lock()
        .unwrap()
        .as_mut()
        .and_then(|pending| pending.remove(&handler));

    if let Some(url) = url {
        if result != 0 && settings::read().enabled {
            let mut guard = GAME.lock().unwrap();
            let game = guard.get_or_insert_with(Game::default);

            if game.store(&url, &read_string(result)) {
                server::publish(Some(game.to_json()));
            }
        }
    }

    result
}

// Switching off drops what was caught
pub fn clear() {
    *GAME.lock().unwrap() = None;

    server::publish(None);
}
