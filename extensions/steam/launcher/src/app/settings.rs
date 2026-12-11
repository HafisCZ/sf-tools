use std::path::Path;

use steam_shared::{read_values, write_values};

#[derive(Default)]
pub struct Settings {
    pub game: Option<String>,
    pub failed: Option<String>,
}

pub fn read(path: &Path) -> Settings {
    let mut settings = Settings::default();

    for value in read_values(path) {
        let text = Some(value.1).filter(|text| !text.is_empty());

        match value.0.as_str() {
            "game" => settings.game = text,
            "failed" => settings.failed = text,
            _ => {}
        }
    }

    settings
}

pub fn write(path: &Path, settings: &Settings) {
    let mut values = Vec::new();

    if let Some(game) = &settings.game {
        values.push(("game", game.clone()));
    }

    if let Some(failed) = &settings.failed {
        values.push(("failed", failed.clone()));
    }

    write_values(path, &values);
}
