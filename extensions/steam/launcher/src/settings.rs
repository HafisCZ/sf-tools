// launcher.txt next to the extension's steam.txt, one key=value per line
use std::fs;
use std::path::Path;

#[derive(Default)]
pub struct Settings {
    // Game folder the player picked, when Steam's libraries don't name it
    pub game: Option<String>,
    // Extension version that crashed the game on start, the previous one is loaded instead
    pub failed: Option<String>,
}

pub fn parse(text: &str) -> Settings {
    let mut settings = Settings::default();

    for line in text.lines() {
        let Some((name, value)) = line.split_once('=') else {
            continue;
        };

        let value = Some(value.to_string()).filter(|value| !value.is_empty());

        match name {
            "game" => settings.game = value,
            "failed" => settings.failed = value,
            _ => {}
        }
    }

    settings
}

pub fn to_text(settings: &Settings) -> String {
    let mut text = String::new();

    if let Some(game) = &settings.game {
        text.push_str(&format!("game={game}\n"));
    }

    if let Some(failed) = &settings.failed {
        text.push_str(&format!("failed={failed}\n"));
    }

    text
}

pub fn read(path: &Path) -> Settings {
    parse(&fs::read_to_string(path).unwrap_or_default())
}

pub fn write(path: &Path, settings: &Settings) {
    if let Some(folder) = path.parent() {
        let _ = fs::create_dir_all(folder);
    }

    let _ = fs::write(path, to_text(settings));
}
