use std::fs;
use std::io::Write;
use std::path::PathBuf;
use std::sync::Mutex;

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
    pub place: Option<Place>,
}

static SETTINGS: Mutex<Option<Settings>> = Mutex::new(None);

fn folder() -> PathBuf {
    PathBuf::from(std::env::var("APPDATA").unwrap_or_default()).join("SFTools")
}

fn load() -> Settings {
    let mut settings = Settings {
        enabled: true,
        site: Site::Live,
        local: "http://localhost:5173".to_string(),
        place: None,
    };

    let mut top = None;
    let mut left = None;

    for line in fs::read_to_string(folder().join("steam.txt"))
        .unwrap_or_default()
        .lines()
    {
        let Some((name, value)) = line.split_once('=') else {
            continue;
        };

        match name {
            "enabled" => settings.enabled = value == "true",
            "site" => {
                settings.site = match value {
                    "beta" => Site::Beta,
                    "local" => Site::Local,
                    _ => Site::Live,
                }
            }
            "local" => settings.local = value.to_string(),
            "top" => top = value.parse().ok(),
            "left" => left = value.parse().ok(),
            _ => {}
        }
    }

    if let (Some(top), Some(left)) = (top, left) {
        settings.place = Some(Place { top, left });
    }

    settings
}

fn save(settings: &Settings) {
    let site = match settings.site {
        Site::Live => "live",
        Site::Beta => "beta",
        Site::Local => "local",
    };

    let mut text = format!(
        "enabled={}\nsite={}\nlocal={}\n",
        settings.enabled, site, settings.local
    );

    if let Some(place) = &settings.place {
        text.push_str(&format!("top={}\nleft={}\n", place.top, place.left));
    }

    let _ = fs::create_dir_all(folder());
    let _ = fs::write(folder().join("steam.txt"), text);
}

pub fn read() -> Settings {
    SETTINGS.lock().unwrap().get_or_insert_with(load).clone()
}

pub fn update(change: impl FnOnce(&mut Settings)) {
    let mut guard = SETTINGS.lock().unwrap();
    let settings = guard.get_or_insert_with(load);

    change(settings);
    save(settings);
}

// The site that gets the data, as the browser writes it in its Origin header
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

// Setup notes only, never game data. Starts empty on every game start
pub fn log(text: &str) {
    static STARTED: Mutex<bool> = Mutex::new(false);

    let mut started = STARTED.lock().unwrap();
    let path = folder().join("steam.log");

    let _ = fs::create_dir_all(folder());

    if !*started {
        let _ = fs::write(&path, "");

        *started = true;
    }

    if let Ok(mut file) = fs::OpenOptions::new().append(true).open(&path) {
        let _ = writeln!(file, "{text}");
    }
}
