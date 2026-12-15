use std::ffi::{c_char, c_void, CStr};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Mutex, OnceLock};

use crate::hook::{self, export};
use crate::paint::{Canvas, Point};
use crate::settings::log;

static FAILURES: AtomicUsize = AtomicUsize::new(0);

fn fail(text: &str) {
    if FAILURES.fetch_add(1, Ordering::SeqCst) < 20 {
        log(text);
    }
}

unsafe fn find_class(assembly: &CStr, namespace: &CStr, name: &CStr) -> Option<usize> {
    let get_domain: extern "C" fn() -> usize = std::mem::transmute(export(c"il2cpp_domain_get"));
    let open_assembly: extern "C" fn(usize, *const c_char) -> usize =
        std::mem::transmute(export(c"il2cpp_domain_assembly_open"));
    let get_image: extern "C" fn(usize) -> usize =
        std::mem::transmute(export(c"il2cpp_assembly_get_image"));
    let class_from_name: extern "C" fn(usize, *const c_char, *const c_char) -> usize =
        std::mem::transmute(export(c"il2cpp_class_from_name"));
    let init_class: extern "C" fn(usize) =
        std::mem::transmute(export(c"il2cpp_runtime_class_init"));

    let opened = open_assembly(get_domain(), assembly.as_ptr());
    let class = if opened == 0 {
        0
    } else {
        class_from_name(get_image(opened), namespace.as_ptr(), name.as_ptr())
    };

    if class == 0 {
        fail(&format!("Could not find {}", name.to_string_lossy()));
        return None;
    }

    init_class(class);

    Some(class)
}

struct Classes {
    object: usize,
    game_object: usize,
    transform: usize,
    rect: usize,
    screen: usize,
    texture: usize,
    color: usize,
    canvas: usize,
    renderer: usize,
    raycaster: usize,
    image: usize,
    events: usize,
    cursor: Option<usize>,
}

unsafe fn find_classes() -> Option<Classes> {
    let core = c"UnityEngine.CoreModule";
    let canvas = c"UnityEngine.UIModule";
    let interface = c"UnityEngine.UI";
    let engine = c"UnityEngine";

    Some(Classes {
        object: find_class(core, engine, c"Object")?,
        game_object: find_class(core, engine, c"GameObject")?,
        transform: find_class(core, engine, c"Transform")?,
        rect: find_class(core, engine, c"RectTransform")?,
        screen: find_class(core, engine, c"Screen")?,
        texture: find_class(core, engine, c"Texture2D")?,
        color: find_class(core, engine, c"Color32")?,
        canvas: find_class(canvas, engine, c"Canvas")?,
        renderer: find_class(canvas, engine, c"CanvasRenderer")?,
        raycaster: find_class(interface, c"UnityEngine.UI", c"GraphicRaycaster")?,
        image: find_class(interface, c"UnityEngine.UI", c"RawImage")?,
        events: find_class(interface, c"UnityEngine.EventSystems", c"EventSystem")?,
        cursor: find_class(c"PlayaCore", c"PlayaGames.Core.UI", c"CursorManager"),
    })
}

unsafe fn get_classes() -> Option<&'static Classes> {
    static CLASSES: OnceLock<Option<Classes>> = OnceLock::new();

    if hook::has_ended() {
        return None;
    }

    CLASSES.get_or_init(|| find_classes()).as_ref()
}

unsafe fn find_method(class: usize, name: &CStr, count: usize) -> Option<usize> {
    let method_from_name: extern "C" fn(usize, *const c_char, i32) -> usize =
        std::mem::transmute(export(c"il2cpp_class_get_method_from_name"));

    let method = method_from_name(class, name.as_ptr(), count as i32);
    if method == 0 {
        fail(&format!("Could not find {}", name.to_string_lossy()));
        return None;
    }

    Some(method)
}

unsafe fn invoke(
    class: usize,
    object: usize,
    name: &CStr,
    arguments: &[*const c_void],
) -> Option<usize> {
    let run: extern "C" fn(usize, usize, *const *const c_void, *mut usize) -> usize =
        std::mem::transmute(export(c"il2cpp_runtime_invoke"));
    let format_exception: extern "C" fn(usize, *mut c_char, i32) =
        std::mem::transmute(export(c"il2cpp_format_exception"));

    let method = find_method(class, name, arguments.len())?;

    let mut exception = 0usize;
    let result = run(method, object, arguments.as_ptr(), &mut exception);

    if exception != 0 {
        let mut text = [0 as c_char; 1024];

        format_exception(exception, text.as_mut_ptr(), text.len() as i32);

        fail(&format!(
            "{} failed: {}",
            name.to_string_lossy(),
            CStr::from_ptr(text.as_ptr()).to_string_lossy()
        ));
        return None;
    }

    Some(result)
}

unsafe fn read<T: Copy>(boxed: usize) -> Option<T> {
    let unbox: extern "C" fn(usize) -> *const T =
        std::mem::transmute(export(c"il2cpp_object_unbox"));

    (boxed != 0).then(|| *unbox(boxed))
}

fn pointer<T>(value: &T) -> *const c_void {
    value as *const T as *const c_void
}

// The game's garbage collector does not see our memory, it has to be told what is still used
struct Held {
    object: usize,
    handle: usize,
}

impl Held {
    unsafe fn new(object: usize) -> Held {
        let new_handle: extern "C" fn(usize, bool) -> usize =
            std::mem::transmute(export(c"il2cpp_gchandle_new"));

        Held {
            object,
            handle: new_handle(object, false),
        }
    }
}

impl Drop for Held {
    fn drop(&mut self) {
        if hook::has_ended() {
            return;
        }

        unsafe {
            let free_handle: extern "C" fn(usize) =
                std::mem::transmute(export(c"il2cpp_gchandle_free"));

            free_handle(self.handle);
        }
    }
}

unsafe fn create_object(class: usize, arguments: &[*const c_void]) -> Option<Held> {
    let new_object: extern "C" fn(usize) -> usize =
        std::mem::transmute(export(c"il2cpp_object_new"));
    let object = Held::new(new_object(class));

    invoke(class, object.object, c".ctor", arguments)?;

    Some(object)
}

unsafe fn create_game_object(name: &CStr) -> Option<Held> {
    let new_string: extern "C" fn(*const c_char) -> usize =
        std::mem::transmute(export(c"il2cpp_string_new"));

    create_object(
        get_classes()?.game_object,
        &[new_string(name.as_ptr()) as *const c_void],
    )
}

unsafe fn add_component(game_object: &Held, class: usize) -> Option<Held> {
    let get_type: extern "C" fn(usize) -> usize =
        std::mem::transmute(export(c"il2cpp_class_get_type"));
    let get_type_object: extern "C" fn(usize) -> usize =
        std::mem::transmute(export(c"il2cpp_type_get_object"));

    let component = invoke(
        get_classes()?.game_object,
        game_object.object,
        c"AddComponent",
        &[get_type_object(get_type(class)) as *const c_void],
    )?;

    (component != 0).then(|| Held::new(component))
}

unsafe fn get_transform(game_object: &Held) -> Option<Held> {
    let transform = invoke(
        get_classes()?.game_object,
        game_object.object,
        c"get_transform",
        &[],
    )?;

    Some(Held::new(transform))
}

struct Root {
    canvas: Held,
    transform: Held,
    scale: f32,
}

static ROOT: Mutex<Option<Root>> = Mutex::new(None);

// The game was built without a way to set Canvas.renderMode, but the engine still has the function
unsafe fn find_set_render_mode() -> Option<usize> {
    let resolve: extern "C" fn(*const c_char) -> usize =
        std::mem::transmute(export(c"il2cpp_resolve_icall"));

    let function = resolve(c"UnityEngine.Canvas::set_renderMode_Injected".as_ptr());
    if function == 0 {
        fail("Could not find set_renderMode");
        return None;
    }

    Some(function)
}

// Everything the pictures use, checked before the first one is created. Without the game's cursor
// functions only the cursor is missing
pub unsafe fn check() -> bool {
    let Some(classes) = get_classes() else {
        return false;
    };

    let methods = [
        (classes.object, c"DontDestroyOnLoad", 1),
        (classes.object, c"Destroy", 1),
        (classes.game_object, c".ctor", 1),
        (classes.game_object, c"AddComponent", 1),
        (classes.game_object, c"get_transform", 0),
        (classes.game_object, c"SetActive", 1),
        (classes.transform, c"SetParent", 2),
        (classes.rect, c"set_anchorMin", 1),
        (classes.rect, c"set_anchorMax", 1),
        (classes.rect, c"set_pivot", 1),
        (classes.rect, c"set_sizeDelta", 1),
        (classes.rect, c"set_anchoredPosition", 1),
        (classes.screen, c"get_width", 0),
        (classes.texture, c".ctor", 2),
        (classes.texture, c"set_hideFlags", 1),
        (classes.texture, c"SetPixels32", 1),
        (classes.texture, c"Apply", 0),
        (classes.canvas, c"GetCachedPtr", 0),
        (classes.canvas, c"set_sortingOrder", 1),
        (classes.canvas, c"set_scaleFactor", 1),
        (classes.image, c"set_texture", 1),
        (classes.image, c"set_color", 1),
        (classes.events, c"get_current", 0),
    ];

    // Counted instead of stopping at the first one, so that the log names all of them
    let missing = methods
        .iter()
        .filter(|method| find_method(method.0, method.1, method.2).is_none())
        .count();

    missing == 0 && find_set_render_mode().is_some()
}

unsafe fn draw_on_screen(canvas: &Held) -> Option<()> {
    let function = find_set_render_mode()?;
    let class = get_classes()?.canvas;
    let native = read::<usize>(invoke(class, canvas.object, c"GetCachedPtr", &[])?)?;
    let set_render_mode: extern "C" fn(usize, i32) = std::mem::transmute(function);

    set_render_mode(native, 0);

    Some(())
}

unsafe fn create_root() -> Option<Root> {
    let classes = get_classes()?;
    let object = create_game_object(c"SFTools")?;

    invoke(
        classes.object,
        0,
        c"DontDestroyOnLoad",
        &[object.object as *const c_void],
    )?;

    let canvas = add_component(&object, classes.canvas)?;

    draw_on_screen(&canvas)?;

    // Above everything the game draws
    invoke(
        classes.canvas,
        canvas.object,
        c"set_sortingOrder",
        &[pointer(&32767i32)],
    )?;

    // Keeps clicks on our pictures away from the game below them
    add_component(&object, classes.raycaster)?;

    Some(Root {
        canvas,
        transform: get_transform(&object)?,
        scale: 1.0,
    })
}

pub unsafe fn start() -> Option<()> {
    let root = create_root()?;

    *ROOT.lock().unwrap() = Some(root);

    Some(())
}

pub unsafe fn has_interface() -> bool {
    get_classes()
        .and_then(|classes| invoke(classes.events, 0, c"get_current", &[]))
        .is_some_and(|events| events != 0)
}

// The game's picture can have a different size than its window, our positions are in window pixels
pub unsafe fn update_scale(window_width: i32) -> Option<()> {
    if window_width <= 0 {
        return None;
    }

    let classes = get_classes()?;
    let width = read::<i32>(invoke(classes.screen, 0, c"get_width", &[])?)?;
    let scale = width as f32 / window_width as f32;

    let mut guard = ROOT.lock().unwrap();
    let root = guard.as_mut()?;

    if scale > 0.0 && scale != root.scale {
        root.scale = scale;

        invoke(
            classes.canvas,
            root.canvas.object,
            c"set_scaleFactor",
            &[pointer(&scale)],
        )?;
    }

    Some(())
}

unsafe fn destroy(object: &Held) {
    if let Some(classes) = get_classes() {
        invoke(
            classes.object,
            0,
            c"Destroy",
            &[object.object as *const c_void],
        );
    }
}

pub struct Texture {
    object: Held,
    width: f32,
    height: f32,
    native: usize,
}

impl Texture {
    pub unsafe fn new(canvas: &Canvas) -> Option<Texture> {
        let new_array: extern "C" fn(usize, usize) -> usize =
            std::mem::transmute(export(c"il2cpp_array_new"));
        let get_header_size: extern "C" fn() -> u32 =
            std::mem::transmute(export(c"il2cpp_array_object_header_size"));

        let classes = get_classes()?;
        let pixels = canvas.to_texture();
        let colors = Held::new(new_array(classes.color, canvas.width * canvas.height));

        std::ptr::copy_nonoverlapping(
            pixels.as_ptr(),
            (colors.object + get_header_size() as usize) as *mut u8,
            pixels.len(),
        );

        let width = canvas.width as i32;
        let height = canvas.height as i32;

        let texture = Texture {
            object: create_object(classes.texture, &[pointer(&width), pointer(&height)])?,
            width: width as f32,
            height: height as f32,
            native: 0,
        };

        // DontUnloadUnusedAsset, the game deletes images that are not shown when it changes scenes
        invoke(
            classes.texture,
            texture.object.object,
            c"set_hideFlags",
            &[pointer(&32i32)],
        )?;
        invoke(
            classes.texture,
            texture.object.object,
            c"SetPixels32",
            &[colors.object as *const c_void],
        )?;
        invoke(classes.texture, texture.object.object, c"Apply", &[])?;

        Some(texture)
    }

    // Filled again and again from rows in Steam's color order, BGRA32 without smaller copies
    pub unsafe fn live(width: usize, height: usize) -> Option<Texture> {
        let classes = get_classes()?;
        let functions = get_stream_functions()?;

        let width = width as i32;
        let height = height as i32;
        let object = create_object(classes.texture, &[pointer(&width), pointer(&height)])?;

        invoke(
            classes.texture,
            object.object,
            c"set_hideFlags",
            &[pointer(&32i32)],
        )?;

        let native = read::<usize>(invoke(
            classes.texture,
            object.object,
            c"GetCachedPtr",
            &[],
        )?)?;

        if native == 0 || !(functions.reinitialize)(native, width, height, 14, false) {
            fail("Could not change the format of a texture");
            return None;
        }

        Some(Texture {
            object,
            width: width as f32,
            height: height as f32,
            native,
        })
    }

    pub fn width(&self) -> f32 {
        self.width
    }

    pub fn height(&self) -> f32 {
        self.height
    }

    pub unsafe fn load(&self, pixels: &[u8]) -> bool {
        let Some(functions) = get_stream_functions() else {
            return false;
        };

        if self.native == 0 || !(functions.load)(self.native, pixels.as_ptr(), pixels.len() as u64)
        {
            return false;
        }

        (functions.apply)(self.native, false, false);

        true
    }
}

struct StreamFunctions {
    reinitialize: extern "C" fn(usize, i32, i32, i32, bool) -> bool,
    load: extern "C" fn(usize, *const u8, u64) -> bool,
    apply: extern "C" fn(usize, bool, bool),
}

// Engine functions the game's own code never calls, so they are reached directly
unsafe fn find_stream_functions() -> Option<StreamFunctions> {
    let resolve: extern "C" fn(*const c_char) -> usize =
        std::mem::transmute(export(c"il2cpp_resolve_icall"));

    let find = |name: &CStr| {
        let function = resolve(name.as_ptr());
        if function == 0 {
            fail(&format!("Could not find {}", name.to_string_lossy()));
        }

        function
    };

    let reinitialize = find(c"UnityEngine.Texture2D::ReinitializeWithTextureFormatImpl_Injected");
    let load = find(c"UnityEngine.Texture2D::LoadRawTextureDataImpl_Injected");
    let apply = find(c"UnityEngine.Texture2D::ApplyImpl_Injected");

    if reinitialize == 0 || load == 0 || apply == 0 {
        return None;
    }

    Some(StreamFunctions {
        reinitialize: std::mem::transmute::<usize, extern "C" fn(usize, i32, i32, i32, bool) -> bool>(
            reinitialize,
        ),
        load: std::mem::transmute::<usize, extern "C" fn(usize, *const u8, u64) -> bool>(load),
        apply: std::mem::transmute::<usize, extern "C" fn(usize, bool, bool)>(apply),
    })
}

unsafe fn get_stream_functions() -> Option<&'static StreamFunctions> {
    static FUNCTIONS: OnceLock<Option<StreamFunctions>> = OnceLock::new();

    if hook::has_ended() {
        return None;
    }

    FUNCTIONS.get_or_init(|| find_stream_functions()).as_ref()
}

pub unsafe fn can_stream() -> bool {
    get_stream_functions().is_some()
}

// Only the panel's loading penguin turns, it stands still without this
pub unsafe fn can_rotate() -> bool {
    get_classes()
        .is_some_and(|classes| find_method(classes.rect, c"set_localEulerAngles", 1).is_some())
}

impl Drop for Texture {
    fn drop(&mut self) {
        unsafe { destroy(&self.object) };
    }
}

pub struct Picture {
    object: Held,
    rect: Held,
    image: Held,
}

impl Picture {
    // The origin is the point of the picture that is put at its position and that it turns around
    pub unsafe fn new(texture: &Texture, origin: Point) -> Option<Picture> {
        let classes = get_classes()?;
        let object = create_game_object(c"SFTools picture")?;

        add_component(&object, classes.rect)?;
        add_component(&object, classes.renderer)?;

        let picture = Picture {
            image: add_component(&object, classes.image)?,
            rect: get_transform(&object)?,
            object,
        };

        let guard = ROOT.lock().unwrap();
        let root = guard.as_ref()?;

        invoke(
            classes.transform,
            picture.rect.object,
            c"SetParent",
            &[root.transform.object as *const c_void, pointer(&false)],
        )?;

        // Unity counts from the bottom, so 1 is the top
        let corner = [0.0f32, 1.0];
        let pivot = [origin.x / texture.width, 1.0 - origin.y / texture.height];

        picture.change(c"set_anchorMin", &corner)?;
        picture.change(c"set_anchorMax", &corner)?;
        picture.change(c"set_pivot", &pivot)?;
        picture.change(c"set_sizeDelta", &[texture.width, texture.height])?;

        picture.set_texture(texture);

        Some(picture)
    }

    unsafe fn change<T>(&self, name: &CStr, value: &T) -> Option<usize> {
        invoke(
            get_classes()?.rect,
            self.rect.object,
            name,
            &[pointer(value)],
        )
    }

    unsafe fn change_image<T>(&self, name: &CStr, value: &T) -> Option<usize> {
        invoke(
            get_classes()?.image,
            self.image.object,
            name,
            &[pointer(value)],
        )
    }

    pub unsafe fn set_texture(&self, texture: &Texture) {
        if let Some(classes) = get_classes() {
            invoke(
                classes.image,
                self.image.object,
                c"set_texture",
                &[texture.object.object as *const c_void],
            );
        }
    }

    pub unsafe fn set_position(&self, x: f32, y: f32) {
        self.change(c"set_anchoredPosition", &[x, -y]);
    }

    pub unsafe fn set_size(&self, width: f32, height: f32) {
        self.change(c"set_sizeDelta", &[width, height]);
    }

    // In degrees clockwise, Unity turns the other way
    pub unsafe fn set_rotation(&self, degrees: f32) {
        self.change(c"set_localEulerAngles", &[0.0, 0.0, -degrees]);
    }

    pub unsafe fn set_opacity(&self, opacity: f32) {
        self.change_image(c"set_color", &[1.0, 1.0, 1.0, opacity]);
    }

    pub unsafe fn set_visible(&self, is_visible: bool) {
        if let Some(classes) = get_classes() {
            invoke(
                classes.game_object,
                self.object.object,
                c"SetActive",
                &[pointer(&is_visible)],
            );
        }
    }
}

impl Drop for Picture {
    fn drop(&mut self) {
        unsafe {
            self.set_visible(false);

            destroy(&self.object);
        }
    }
}

unsafe fn change_cursor(name: &CStr) {
    if let Some(class) = get_classes().and_then(|classes| classes.cursor) {
        invoke(class, 0, name, &[]);
    }
}

static IS_HAND: AtomicBool = AtomicBool::new(false);

pub unsafe fn update_cursor(is_hovered: bool, is_forced: bool) {
    let was_hovered = IS_HAND.swap(is_hovered, Ordering::SeqCst);
    if is_hovered == was_hovered && !(is_hovered && is_forced) {
        return;
    }

    change_cursor(if is_hovered {
        c"SetHand"
    } else {
        c"SetDefault"
    });
}

// The game ignores other cursor changes until the drag ends
pub unsafe fn start_drag_cursor() {
    change_cursor(c"StartDragAndDrop");
}

pub unsafe fn end_drag_cursor() {
    change_cursor(c"EndDragAndDrop");

    IS_HAND.store(false, Ordering::SeqCst);
}
