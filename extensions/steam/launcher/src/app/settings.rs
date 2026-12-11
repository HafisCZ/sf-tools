use std::path::Path;

use steam_shared::{read_values, write_values};

#[derive(Default)]
pub struct Settings {
    pub game: Option<String>,
}

pub fn read(path: &Path) -> Settings {
    let mut settings = Settings::default();

    for value in read_values(path) {
        if value.0 == "game" && !value.1.is_empty() {
            settings.game = Some(value.1);
        }
    }

    settings
}

pub fn write(path: &Path, settings: &Settings) {
    let mut values = Vec::new();

    if let Some(game) = &settings.game {
        values.push(("game", game.clone()));
    }

    write_values(path, &values);
}
