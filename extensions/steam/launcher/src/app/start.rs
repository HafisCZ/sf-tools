use std::path::{Path, PathBuf};

use steam_shared::{data_folder, LAUNCHER_SETTINGS_FILE};

use super::settings::{self, Settings};
use super::{dialog, launch, package, shell, steam, EXTENSION_FILE};

const INFO: &str = concat!("Version: ", env!("CARGO_PKG_VERSION"));

fn tell(heading: &str, text: &str) {
    dialog::ask(&dialog::Dialog {
        heading,
        info: INFO,
        text,
        buttons: &[dialog::CLOSE],
        ..Default::default()
    });

    dialog::close();
}

const CHOOSE_FOLDER: dialog::Button = dialog::Button {
    id: 105,
    label: "Choose folder",
};

fn ask_for_game() -> Option<PathBuf> {
    loop {
        let answer = dialog::ask(&dialog::Dialog {
            heading: "Shakes & Fidget not found",
            info: INFO,
            text: "The SFTools extension could not find the game in your Steam libraries. Install it in Steam first, or choose the folder where it is installed.",
            buttons: &[CHOOSE_FOLDER],
            has_cancel: true,
        });

        if answer != CHOOSE_FOLDER.id {
            return None;
        }

        let folder = shell::pick_folder("Choose the Shakes & Fidget folder")
            .filter(|folder| folder.join(steam::GAME_FILE).is_file());

        if folder.is_some() {
            return folder;
        }
    }
}

fn find_game(current: &mut Settings, settings_path: &Path) -> Option<PathBuf> {
    let remembered = current
        .game
        .clone()
        .map(PathBuf::from)
        .filter(|game| game.join(steam::GAME_FILE).is_file());

    if let Some(game) = remembered.or_else(steam::find_game) {
        return Some(game);
    }

    let picked = ask_for_game();

    dialog::close();

    let game = picked?;

    current.game = Some(game.display().to_string());
    settings::write(settings_path, current);

    Some(game)
}

fn find_extension() -> Option<PathBuf> {
    let program = std::env::current_exe().ok()?;
    let library = program.parent()?.join(EXTENSION_FILE);

    if !package::is_packaged() {
        return library.is_file().then_some(library);
    }

    // The game cannot load the file from the Store package folder, so it gets a copy outside of it
    let folder = package::storage_folder()?;
    let copy = folder.join(EXTENSION_FILE);

    std::fs::create_dir_all(&folder).ok()?;
    std::fs::copy(library, &copy).ok()?;

    Some(copy)
}

pub fn start() {
    if !steam::wait_for_steam() {
        tell(
            "Steam is not ready",
            "The game needs Steam to be running and logged in. Start Steam, log in and then start Shakes & Fidget (SFTools) again.",
        );

        return;
    }

    let settings_path = data_folder().join(LAUNCHER_SETTINGS_FILE);
    let mut current = settings::read(&settings_path);

    let Some(game) = find_game(&mut current, &settings_path) else {
        return;
    };

    if steam::is_running(steam::GAME_FILE) {
        let has_closed = dialog::wait_until(
            &dialog::Dialog {
                heading: "Shakes & Fidget is running",
                info: INFO,
                text: "Close the game. It will start again with the SFTools extension right after.",
                has_cancel: true,
                ..Default::default()
            },
            &|| !steam::is_running(steam::GAME_FILE),
        );

        dialog::close();

        if !has_closed {
            return;
        }
    }

    let Some(library) = find_extension() else {
        tell(
            "Extension file is missing",
            "The SFTools extension file could not be found or copied. Install Shakes & Fidget (SFTools) again.",
        );

        return;
    };

    let overlay = steam::find_overlay();

    let Some(is_extension_loaded) = launch::start(&game, overlay.as_deref(), &library) else {
        tell(
            "Shakes & Fidget did not start",
            &format!(
                "The game could not be started from {}.",
                game.join(steam::GAME_FILE).display()
            ),
        );

        return;
    };

    if !is_extension_loaded {
        tell(
            "Extension could not be loaded",
            "The game started without the SFTools extension. To try again, close the game and start Shakes & Fidget (SFTools).",
        );
    }
}
