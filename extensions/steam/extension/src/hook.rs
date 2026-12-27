use std::collections::HashMap;
use std::ffi::{c_char, CStr};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use retour::RawDetour;
use windows_sys::Win32::System::LibraryLoader::{GetModuleHandleA, GetProcAddress};

use crate::game::Game;
use crate::settings::{self, log};
use crate::tally::Tally;
use crate::{health, server};

static GAME_CODE: AtomicUsize = AtomicUsize::new(0);
static IS_READY: AtomicBool = AtomicBool::new(false);

static INIT: AtomicUsize = AtomicUsize::new(0);
static SHUTDOWN: AtomicUsize = AtomicUsize::new(0);
static SEND: AtomicUsize = AtomicUsize::new(0);
static GET_TEXT: AtomicUsize = AtomicUsize::new(0);
static GET_URL: AtomicUsize = AtomicUsize::new(0);
static GET_HANDLER: AtomicUsize = AtomicUsize::new(0);

static PENDING: Mutex<Option<HashMap<usize, String>>> = Mutex::new(None);

static GAME: Mutex<Option<Game>> = Mutex::new(None);
static TALLY: Mutex<Option<Tally>> = Mutex::new(None);

pub unsafe fn export(name: &CStr) -> usize {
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
                health::fail(&format!("Could not enable the {name} hook: {error}"));
            }

            std::mem::forget(detour);
        }
        Err(error) => health::fail(&format!("Could not hook {name}: {error}")),
    }
}

pub fn install() -> bool {
    unsafe {
        let mut waited = 0;

        while GetModuleHandleA(c"GameAssembly.dll".as_ptr() as *const u8).is_null() {
            std::thread::sleep(Duration::from_millis(1));

            waited += 1;

            if waited > 60000 {
                health::fail("Could not find GameAssembly.dll");
                return false;
            }
        }

        GAME_CODE.store(
            GetModuleHandleA(c"GameAssembly.dll".as_ptr() as *const u8) as usize,
            Ordering::SeqCst,
        );

        if !health::has_functions() {
            return false;
        }

        let init = export(c"il2cpp_init");
        let shutdown = export(c"il2cpp_shutdown");

        if !health::can_hook(init, "il2cpp_init") || !health::can_hook(shutdown, "il2cpp_shutdown")
        {
            return false;
        }

        detour(init, init_hook as *const () as usize, &INIT, "il2cpp_init");
        detour(
            shutdown,
            shutdown_hook as *const () as usize,
            &SHUTDOWN,
            "il2cpp_shutdown",
        );

        // Fallback for when il2cpp_init already ran before the hook was in place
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

static HAS_ENDED: AtomicBool = AtomicBool::new(false);

// The game's window still gets messages after this, but any call into the game's code crashes
pub fn has_ended() -> bool {
    HAS_ENDED.load(Ordering::SeqCst)
}

unsafe extern "C" fn shutdown_hook() {
    HAS_ENDED.store(true, Ordering::SeqCst);

    let original: extern "C" fn() = std::mem::transmute(SHUTDOWN.load(Ordering::SeqCst));

    original();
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

    // The first field of an il2cpp method is the address of its code
    let code = if method == 0 {
        0
    } else {
        *(method as *const usize)
    };

    if code == 0 {
        health::fail(&format!(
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
        health::fail("Could not find the web request module");
        return;
    }

    let send = find_method(web, c"UnityWebRequest", c"SendWebRequest");
    let get_url = find_method(web, c"UnityWebRequest", c"get_url");
    let get_handler = find_method(web, c"UnityWebRequest", c"get_downloadHandler");
    let get_text = find_method(web, c"DownloadHandler", c"get_text");

    if send == 0 || get_url == 0 || get_handler == 0 || get_text == 0 {
        return;
    }

    if !health::can_hook(send, "SendWebRequest") || !health::can_hook(get_text, "get_text") {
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

// An il2cpp string has its length at 0x10 and its UTF-16 text at 0x14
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

static HAS_REQUEST: AtomicBool = AtomicBool::new(false);

// True once the game's own code is running, its first web request comes early on the loading screen
pub fn has_request() -> bool {
    HAS_REQUEST.load(Ordering::SeqCst)
}

unsafe extern "C" fn send_hook(request: usize, method: usize) -> usize {
    HAS_REQUEST.store(true, Ordering::SeqCst);

    let get_url: extern "C" fn(usize, usize) -> usize =
        std::mem::transmute(GET_URL.load(Ordering::SeqCst));
    let get_handler: extern "C" fn(usize, usize) -> usize =
        std::mem::transmute(GET_HANDLER.load(Ordering::SeqCst));

    let url = read_string(get_url(request, 0));
    let handler = get_handler(request, 0);

    if handler != 0 {
        let mut guard = PENDING.lock().unwrap();
        let pending = guard.get_or_insert_with(HashMap::new);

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

            if let Some(changed_items) = game.store(&url, &read_string(result)) {
                let mut tally = TALLY.lock().unwrap();

                if let Some(tally) = tally.as_mut() {
                    tally.add(game, &changed_items, get_time());
                }

                server::publish(Some(game.to_json()), tally.clone());
            }
        }
    }

    result
}

pub fn clear() {
    *GAME.lock().unwrap() = None;
    *TALLY.lock().unwrap() = None;

    server::publish(None, None);
}

fn get_time() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

pub fn has_tally() -> bool {
    TALLY.lock().unwrap().is_some()
}

pub fn start_tally() {
    let game = GAME.lock().unwrap();
    let tally = Tally::start(game.as_ref(), get_time());

    *TALLY.lock().unwrap() = Some(tally.clone());

    server::publish_tally(Some(tally));
}

pub fn end_tally() {
    let _game = GAME.lock().unwrap();

    *TALLY.lock().unwrap() = None;

    server::publish_tally(None);
}
