use std::ffi::{c_char, c_void, CStr, CString};
use std::ptr::null;

use windows_sys::Win32::Foundation::HMODULE;
use windows_sys::Win32::System::LibraryLoader::{GetModuleHandleA, GetProcAddress};

use crate::settings::log;

#[repr(C)]
struct Message {
    user: i32,
    callback: i32,
    data: *const u8,
    size: i32,
}

#[repr(C)]
#[derive(Clone, Copy)]
struct CallCompleted {
    call: u64,
    callback: i32,
    size: u32,
}

#[repr(C)]
#[derive(Clone, Copy)]
struct NeedsPaint {
    browser: u32,
    pixels: *const u8,
    width: u32,
    height: u32,
    update_x: u32,
    update_y: u32,
    update_width: u32,
    update_height: u32,
    scroll_x: u32,
    scroll_y: u32,
    page_scale: f32,
    page: u32,
}

// The other callbacks that are read start with the browser and one text or number
#[repr(C)]
#[derive(Clone, Copy)]
struct WithText {
    browser: u32,
    text: *const c_char,
}

#[repr(C)]
#[derive(Clone, Copy)]
struct WithNumber {
    browser: u32,
    number: u32,
}

const CALL_COMPLETED: i32 = 703;
const BROWSER_READY: i32 = 4501;
const NEEDS_PAINT: i32 = 4502;
const START_REQUEST: i32 = 4503;
const OPEN_IN_NEW_TAB: i32 = 4507;
const ALERT: i32 = 4514;
const CONFIRM: i32 = 4515;
const FILE_DIALOG: i32 = 4516;
const NEW_WINDOW: i32 = 4521;
const SET_CURSOR: i32 = 4522;
const RESTARTED: i32 = 4527;

unsafe fn read_text(text: *const c_char) -> String {
    if text.is_null() {
        return String::new();
    }

    CStr::from_ptr(text).to_string_lossy().into_owned()
}

unsafe fn find_steam() -> HMODULE {
    GetModuleHandleA(c"steam_api64.dll".as_ptr() as *const u8)
}

macro_rules! functions {
    ($($field:ident = $name:literal : fn($($argument:ty),*) $(-> $result:ty)?;)*) => {
        struct Functions {
            $($field: unsafe extern "C" fn($($argument),*) $(-> $result)?,)*
        }

        impl Functions {
            unsafe fn load(library: HMODULE) -> Option<Functions> {
                Some(Functions {
                    $($field: {
                        let Some(address) = GetProcAddress(library, concat!($name, "\0").as_ptr()) else {
                            log(concat!("Could not find ", $name));
                            return None;
                        };

                        std::mem::transmute::<unsafe extern "system" fn() -> isize, unsafe extern "C" fn($($argument),*) $(-> $result)?>(address)
                    },)*
                })
            }
        }
    };
}

functions! {
    create_interface = "SteamInternal_CreateInterface": fn(*const c_char) -> usize;
    get_pipe = "SteamAPI_GetHSteamPipe": fn() -> i32;
    run_frame = "SteamAPI_ManualDispatch_RunFrame": fn(i32);
    next_callback = "SteamAPI_ManualDispatch_GetNextCallback": fn(i32, *mut Message) -> bool;
    free_callback = "SteamAPI_ManualDispatch_FreeLastCallback": fn(i32);
    call_result = "SteamAPI_ManualDispatch_GetAPICallResult": fn(i32, u64, *mut c_void, i32, i32, *mut bool) -> bool;
    create_pipe = "SteamAPI_ISteamClient_CreateSteamPipe": fn(usize) -> i32;
    release_pipe = "SteamAPI_ISteamClient_BReleaseSteamPipe": fn(usize, i32) -> bool;
    connect_user = "SteamAPI_ISteamClient_ConnectToGlobalUser": fn(usize, i32) -> i32;
    release_user = "SteamAPI_ISteamClient_ReleaseUser": fn(usize, i32, i32);
    get_surface = "SteamAPI_ISteamClient_GetISteamHTMLSurface": fn(usize, i32, i32, *const c_char) -> usize;
    surface_init = "SteamAPI_ISteamHTMLSurface_Init": fn(usize) -> bool;
    surface_shutdown = "SteamAPI_ISteamHTMLSurface_Shutdown": fn(usize) -> bool;
    create_browser = "SteamAPI_ISteamHTMLSurface_CreateBrowser": fn(usize, *const c_char, *const c_char) -> u64;
    remove_browser = "SteamAPI_ISteamHTMLSurface_RemoveBrowser": fn(usize, u32);
    load_url = "SteamAPI_ISteamHTMLSurface_LoadURL": fn(usize, u32, *const c_char, *const c_char);
    set_size = "SteamAPI_ISteamHTMLSurface_SetSize": fn(usize, u32, u32, u32);
    mouse_up = "SteamAPI_ISteamHTMLSurface_MouseUp": fn(usize, u32, i32);
    mouse_down = "SteamAPI_ISteamHTMLSurface_MouseDown": fn(usize, u32, i32);
    mouse_double = "SteamAPI_ISteamHTMLSurface_MouseDoubleClick": fn(usize, u32, i32);
    mouse_move = "SteamAPI_ISteamHTMLSurface_MouseMove": fn(usize, u32, i32, i32);
    mouse_wheel = "SteamAPI_ISteamHTMLSurface_MouseWheel": fn(usize, u32, i32);
    key_down = "SteamAPI_ISteamHTMLSurface_KeyDown": fn(usize, u32, u32, i32, bool);
    key_up = "SteamAPI_ISteamHTMLSurface_KeyUp": fn(usize, u32, u32, i32);
    key_char = "SteamAPI_ISteamHTMLSurface_KeyChar": fn(usize, u32, u32, i32);
    set_key_focus = "SteamAPI_ISteamHTMLSurface_SetKeyFocus": fn(usize, u32, bool);
    set_dpi_scale = "SteamAPI_ISteamHTMLSurface_SetDPIScalingFactor": fn(usize, u32, f32);
    allow_request = "SteamAPI_ISteamHTMLSurface_AllowStartRequest": fn(usize, u32, bool);
    answer_dialog = "SteamAPI_ISteamHTMLSurface_JSDialogResponse": fn(usize, u32, bool);
    answer_files = "SteamAPI_ISteamHTMLSurface_FileLoadDialogResponse": fn(usize, u32, *const *const c_char);
}

pub enum Event {
    Painted,
    OpenOutside(String),
    Cursor(u32),
}

// Rows from bottom to top, the order Unity wants
#[derive(Default)]
pub struct Frame {
    pub width: usize,
    pub height: usize,
    pub pixels: Vec<u8>,
}

pub struct Browser {
    functions: Functions,
    client: usize,
    pipe: i32,
    user: i32,
    surface: usize,
    handle: u32,
    origin: String,
    url: String,
    size: (u32, u32),
    scale: f32,
    pub frame: Frame,
}

impl Browser {
    // Its own connection to Steam, so the game's own callback reading never sees ours
    pub unsafe fn start(origin: &str, url: &str) -> Option<Browser> {
        let module = find_steam();
        if module.is_null() {
            log("Steam is not loaded in the game");
            return None;
        }

        let functions = Functions::load(module)?;

        let client = (functions.create_interface)(c"SteamClient020".as_ptr());
        if client == 0 {
            log("Could not get the Steam client");
            return None;
        }

        let pipe = (functions.create_pipe)(client);
        let user = (functions.connect_user)(client, pipe);

        let surface = (functions.get_surface)(
            client,
            user,
            pipe,
            c"STEAMHTMLSURFACE_INTERFACE_VERSION_005".as_ptr(),
        );

        if pipe == 0 || user == 0 || surface == 0 || !(functions.surface_init)(surface) {
            log("Could not start Steam's browser");
            return None;
        }

        if (functions.create_browser)(surface, c"SFTools".as_ptr(), null()) == 0 {
            log("Steam did not create a browser");
            return None;
        }

        Some(Browser {
            functions,
            client,
            pipe,
            user,
            surface,
            handle: 0,
            origin: origin.to_string(),
            url: url.to_string(),
            size: (0, 0),
            scale: 1.0,
            frame: Frame::default(),
        })
    }

    unsafe fn is_steam_running(&self) -> bool {
        !find_steam().is_null() && (self.functions.get_pipe)() != 0
    }

    unsafe fn is_ready(&self) -> bool {
        self.handle != 0 && self.is_steam_running()
    }

    pub unsafe fn set_size(&mut self, width: u32, height: u32, scale: f32) {
        self.size = (width, height);
        self.scale = scale;

        if self.is_ready() {
            (self.functions.set_size)(self.surface, self.handle, width, height);
            (self.functions.set_dpi_scale)(self.surface, self.handle, scale);
        }
    }

    unsafe fn become_ready(&mut self, handle: u32) {
        self.handle = handle;

        let url = CString::new(self.url.as_str()).unwrap_or_default();

        self.set_size(self.size.0, self.size.1, self.scale);

        (self.functions.set_key_focus)(self.surface, handle, true);
        (self.functions.load_url)(self.surface, handle, url.as_ptr(), null());
    }

    unsafe fn read_call(&mut self, completed: CallCompleted) {
        if completed.callback != BROWSER_READY {
            return;
        }

        let mut handle = 0u32;
        let mut has_failed = false;

        let has_result = (self.functions.call_result)(
            self.pipe,
            completed.call,
            &mut handle as *mut u32 as *mut c_void,
            4,
            BROWSER_READY,
            &mut has_failed,
        );

        if has_result && !has_failed && handle != 0 {
            self.become_ready(handle);
        } else {
            log("Steam's browser did not start");
        }
    }

    unsafe fn paint(&mut self, update: &NeedsPaint) {
        if update.pixels.is_null() || update.width == 0 || update.height == 0 {
            return;
        }

        let width = update.width as usize;
        let height = update.height as usize;
        let row = width * 4;
        let is_resized = self.frame.width != width || self.frame.height != height;

        if is_resized {
            self.frame = Frame {
                width,
                height,
                pixels: vec![0; row * height],
            };
        }

        let is_part = !is_resized
            && update.update_x + update.update_width <= update.width
            && update.update_y + update.update_height <= update.height
            && update.update_width > 0
            && update.update_height > 0;

        let left = if is_part { update.update_x as usize } else { 0 };
        let top = if is_part { update.update_y as usize } else { 0 };
        let columns = if is_part {
            update.update_width as usize
        } else {
            width
        };
        let rows = if is_part {
            update.update_height as usize
        } else {
            height
        };

        for y in top..top + rows {
            std::ptr::copy_nonoverlapping(
                update.pixels.add(y * row + left * 4),
                self.frame
                    .pixels
                    .as_mut_ptr()
                    .add((height - 1 - y) * row + left * 4),
                columns * 4,
            );
        }
    }

    fn is_inside_site(&self, url: &str) -> bool {
        url == self.origin || url.starts_with(&format!("{}/", self.origin))
    }

    unsafe fn read_callback(&mut self, message: &Message, events: &mut Vec<Event>) {
        match message.callback {
            CALL_COMPLETED => self.read_call(*(message.data as *const CallCompleted)),
            NEEDS_PAINT => {
                self.paint(&*(message.data as *const NeedsPaint));

                events.push(Event::Painted);
            }
            RESTARTED => {
                self.handle = *(message.data as *const u32);

                log("Steam's browser restarted itself");
            }
            START_REQUEST => {
                let url = read_text((*(message.data as *const WithText)).text);
                let is_allowed = self.is_inside_site(&url);

                (self.functions.allow_request)(self.surface, self.handle, is_allowed);

                if !is_allowed {
                    events.push(Event::OpenOutside(url));
                }
            }
            OPEN_IN_NEW_TAB | NEW_WINDOW => {
                events.push(Event::OpenOutside(read_text(
                    (*(message.data as *const WithText)).text,
                )));
            }
            SET_CURSOR => events.push(Event::Cursor((*(message.data as *const WithNumber)).number)),
            ALERT | CONFIRM => (self.functions.answer_dialog)(self.surface, self.handle, true),
            FILE_DIALOG => {
                let files = [null::<c_char>()];

                (self.functions.answer_files)(self.surface, self.handle, files.as_ptr());
            }
            _ => {}
        }
    }

    pub unsafe fn update(&mut self) -> Vec<Event> {
        let mut events = Vec::new();
        let mut message = Message {
            user: 0,
            callback: 0,
            data: null(),
            size: 0,
        };

        if !self.is_steam_running() {
            return events;
        }

        (self.functions.run_frame)(self.pipe);

        while (self.functions.next_callback)(self.pipe, &mut message) {
            self.read_callback(&message, &mut events);

            (self.functions.free_callback)(self.pipe);
        }

        events
    }

    pub unsafe fn move_mouse(&self, x: i32, y: i32) {
        if self.is_ready() {
            (self.functions.mouse_move)(self.surface, self.handle, x, y);
        }
    }

    pub unsafe fn press_mouse(&self, button: i32, is_double: bool) {
        if !self.is_ready() {
            return;
        }

        if is_double {
            (self.functions.mouse_double)(self.surface, self.handle, button);
        } else {
            (self.functions.mouse_down)(self.surface, self.handle, button);
        }
    }

    pub unsafe fn release_mouse(&self, button: i32) {
        if self.is_ready() {
            (self.functions.mouse_up)(self.surface, self.handle, button);
        }
    }

    pub unsafe fn turn_wheel(&self, delta: i32) {
        if self.is_ready() {
            (self.functions.mouse_wheel)(self.surface, self.handle, delta);
        }
    }

    pub unsafe fn set_focus(&self, is_focused: bool) {
        if self.is_ready() {
            (self.functions.set_key_focus)(self.surface, self.handle, is_focused);
        }
    }

    pub unsafe fn press_key(&self, key: u32, modifiers: i32) {
        if self.is_ready() {
            (self.functions.key_down)(self.surface, self.handle, key, modifiers, false);
        }
    }

    pub unsafe fn release_key(&self, key: u32, modifiers: i32) {
        if self.is_ready() {
            (self.functions.key_up)(self.surface, self.handle, key, modifiers);
        }
    }

    pub unsafe fn type_character(&self, character: u32, modifiers: i32) {
        if self.is_ready() {
            (self.functions.key_char)(self.surface, self.handle, character, modifiers);
        }
    }

    pub unsafe fn stop(&self) {
        if !self.is_steam_running() {
            return;
        }

        if self.is_ready() {
            (self.functions.remove_browser)(self.surface, self.handle);
        }

        (self.functions.surface_shutdown)(self.surface);
        (self.functions.release_user)(self.client, self.pipe, self.user);
        (self.functions.release_pipe)(self.client, self.pipe);
    }
}
