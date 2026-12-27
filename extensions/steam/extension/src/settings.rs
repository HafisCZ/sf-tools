use std::fs;
use std::io::Write;
use std::sync::Mutex;

use steam_shared::{
    data_folder, read_values, write_values, EXTENSION_LOG_FILE, EXTENSION_SETTINGS_FILE,
};

#[derive(Clone, Copy, PartialEq)]
pub enum Site {
    Live,
    Beta,
    Local,
}

#[derive(Clone)]
pub struct Place {
    pub top: i32,
    pub left: i32,
}

#[derive(Clone)]
pub struct Size {
    pub width: i32,
    pub height: i32,
}

#[derive(Clone)]
pub struct Settings {
    pub enabled: bool,
    pub site: Site,
    pub local: String,
    pub overlay: bool,
    pub tab: bool,
    pub place: Option<Place>,
    pub popup: bool,
    pub popup_position: Option<Place>,
    pub popup_size: Size,
}

static SETTINGS: Mutex<Option<Settings>> = Mutex::new(None);

fn load() -> Settings {
    let mut settings = Settings {
        enabled: true,
        site: Site::Live,
        local: "http://localhost:5173".to_string(),
        overlay: true,
        tab: true,
        place: None,
        popup: false,
        popup_position: None,
        popup_size: Size {
            width: 420,
            height: 640,
        },
    };

    let mut top = None;
    let mut left = None;
    let mut popup_top = None;
    let mut popup_left = None;
    let mut popup_width = None;
    let mut popup_height = None;

    for value in read_values(&data_folder().join(EXTENSION_SETTINGS_FILE)) {
        match value.0.as_str() {
            "enabled" => settings.enabled = value.1 == "true",
            "site" => {
                settings.site = match value.1.as_str() {
                    "beta" => Site::Beta,
                    "local" => Site::Local,
                    _ => Site::Live,
                }
            }
            "local" => settings.local = value.1,
            "overlay" => settings.overlay = value.1 == "true",
            "tab" => settings.tab = value.1 == "true",
            "top" => top = value.1.parse().ok(),
            "left" => left = value.1.parse().ok(),
            "popup" => settings.popup = value.1 == "true",
            "popup_top" => popup_top = value.1.parse().ok(),
            "popup_left" => popup_left = value.1.parse().ok(),
            "popup_width" => popup_width = value.1.parse().ok(),
            "popup_height" => popup_height = value.1.parse().ok(),
            _ => {}
        }
    }

    if let (Some(top), Some(left)) = (top, left) {
        settings.place = Some(Place { top, left });
    }

    if let (Some(top), Some(left)) = (popup_top, popup_left) {
        settings.popup_position = Some(Place { top, left });
    }

    if let (Some(width), Some(height)) = (popup_width, popup_height) {
        settings.popup_size = Size { width, height };
    }

    settings
}

fn write(settings: &Settings) {
    let site = match settings.site {
        Site::Live => "live",
        Site::Beta => "beta",
        Site::Local => "local",
    };

    let mut values = vec![
        ("enabled", settings.enabled.to_string()),
        ("site", site.to_string()),
        ("local", settings.local.clone()),
        ("overlay", settings.overlay.to_string()),
        ("tab", settings.tab.to_string()),
        ("popup", settings.popup.to_string()),
        ("popup_width", settings.popup_size.width.to_string()),
        ("popup_height", settings.popup_size.height.to_string()),
    ];

    if let Some(place) = &settings.place {
        values.push(("top", place.top.to_string()));
        values.push(("left", place.left.to_string()));
    }

    if let Some(position) = &settings.popup_position {
        values.push(("popup_top", position.top.to_string()));
        values.push(("popup_left", position.left.to_string()));
    }

    write_values(&data_folder().join(EXTENSION_SETTINGS_FILE), &values);
}

pub fn read() -> Settings {
    SETTINGS.lock().unwrap().get_or_insert_with(load).clone()
}

pub fn change(change: impl FnOnce(&mut Settings)) {
    change(SETTINGS.lock().unwrap().get_or_insert_with(load));
}

pub fn save() {
    write(SETTINGS.lock().unwrap().get_or_insert_with(load));
}

pub fn update(change: impl FnOnce(&mut Settings)) {
    let mut guard = SETTINGS.lock().unwrap();
    let settings = guard.get_or_insert_with(load);

    change(settings);
    write(settings);
}

pub fn get_origin(settings: &Settings) -> Option<String> {
    match settings.site {
        Site::Live => Some("https://sftools.mar21.eu".to_string()),
        Site::Beta => Some("https://beta.sftools.mar21.eu".to_string()),
        Site::Local => {
            let address = settings.local.trim().to_lowercase();
            let address = if address.contains("://") {
                address
            } else {
                format!("http://{address}")
            };

            let (protocol, rest) = address.split_once("://")?;
            let host = rest.split(['/', '?', '#']).next()?;

            if (protocol == "http" || protocol == "https") && !host.is_empty() {
                Some(format!("{protocol}://{host}"))
            } else {
                None
            }
        }
    }
}

pub fn log(text: &str) {
    static STARTED: Mutex<bool> = Mutex::new(false);

    let mut started = STARTED.lock().unwrap();
    let folder = data_folder();
    let path = folder.join(EXTENSION_LOG_FILE);

    let _ = fs::create_dir_all(folder);

    if !*started {
        let _ = fs::write(&path, "");

        *started = true;
    }

    if let Ok(mut file) = fs::OpenOptions::new().append(true).open(&path) {
        let _ = writeln!(file, "{text}");
    }
}
