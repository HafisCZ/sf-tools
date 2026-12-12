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
pub struct Settings {
    pub enabled: bool,
    pub site: Site,
    pub local: String,
    pub site_as_overlay: bool,
    pub place: Option<Place>,
}

static SETTINGS: Mutex<Option<Settings>> = Mutex::new(None);

fn load() -> Settings {
    let mut settings = Settings {
        enabled: true,
        site: Site::Live,
        local: "http://localhost:5173".to_string(),
        site_as_overlay: false,
        place: None,
    };

    let mut top = None;
    let mut left = None;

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
            "site_as_overlay" => settings.site_as_overlay = value.1 == "true",
            "top" => top = value.1.parse().ok(),
            "left" => left = value.1.parse().ok(),
            _ => {}
        }
    }

    if let (Some(top), Some(left)) = (top, left) {
        settings.place = Some(Place { top, left });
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
        ("site_as_overlay", settings.site_as_overlay.to_string()),
    ];

    if let Some(place) = &settings.place {
        values.push(("top", place.top.to_string()));
        values.push(("left", place.left.to_string()));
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
