use std::path::{Path, PathBuf};

use steam_shared::{data_folder, LAUNCHER_SETTINGS_FILE};

use super::settings::{self, Settings};
use super::{
    dialog, install_folder, installed_version, launch, release, shell, steam, update, version_line,
    wait_for_game_to_close,
};

fn tell(heading: &str, text: &str) {
    dialog::ask(&dialog::Dialog {
        heading,
        info: &version_line(&installed_version()),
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
    let info = version_line(&installed_version());

    loop {
        let answer = dialog::ask(&dialog::Dialog {
            heading: "Shakes & Fidget not found",
            info: &info,
            text: "The SFTools extension could not find the game in your Steam libraries. Install it in Steam first, or choose the folder where it is installed.",
            buttons: &[CHOOSE_FOLDER],
            has_cancel: true,
            ..Default::default()
        });

        if answer.button != CHOOSE_FOLDER.id {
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

enum Updated {
    Restarted,
    Continue,
}

fn run_update(folder: &Path, settings_path: &Path) -> Updated {
    let Some(fetched) = update::fetch_release(Some(4_000)) else {
        return Updated::Continue;
    };

    let installed = update::read_installed_version(folder).unwrap_or_default();
    if !release::is_newer(&fetched.release.version, &installed) {
        return Updated::Continue;
    }

    let names = update::find_changed(&fetched.release, folder);
    let info = format!(
        "Version: {} to {}",
        installed_version(),
        fetched.release.version
    );

    let downloaded = dialog::run_with_progress(
        &dialog::Dialog {
            heading: "Updating SFTools extension",
            info: &info,
            text: "Downloading the new version of the SFTools extension. The game starts right after.",
            has_cancel: true,
            ..Default::default()
        },
        move |progress| update::download_files(fetched, &names, progress),
    )
    .flatten();

    dialog::close();

    let Some(downloaded) = downloaded else {
        return Updated::Continue;
    };

    if update::write_files(folder, &downloaded).is_err() {
        return Updated::Continue;
    }

    let mut current = settings::read(settings_path);

    current.failed = None;
    settings::write(settings_path, &current);

    if update::has_new_launcher(&downloaded) {
        shell::refresh_icons();

        let arguments: Vec<String> = std::env::args().skip(1).collect();
        let is_started = std::process::Command::new(folder.join(release::LAUNCHER_FILE))
            .args(arguments)
            .spawn()
            .is_ok();

        if is_started {
            return Updated::Restarted;
        }
    }

    Updated::Continue
}

// An extension version that crashed the game is skipped for the previous one
fn pick_extension(folder: &Path, is_bad: bool) -> Option<PathBuf> {
    let previous = folder.join(update::PREVIOUS_EXTENSION_FILE);

    if !is_bad {
        Some(folder.join(release::EXTENSION_FILE))
    } else if previous.is_file() {
        Some(previous)
    } else {
        None
    }
}

pub fn start() {
    let folder = install_folder();
    let settings_path = data_folder().join(LAUNCHER_SETTINGS_FILE);

    let _ = std::fs::remove_file(folder.join(update::OLD_LAUNCHER_FILE));

    if let Updated::Restarted = run_update(&folder, &settings_path) {
        return;
    }

    if !steam::wait_for_steam() {
        tell(
            "Steam is not ready",
            "The game needs Steam to be running and logged in. Start Steam, log in and then use the Shakes & Fidget (SFTools) shortcut again.",
        );

        return;
    }

    let mut current = settings::read(&settings_path);

    let Some(game) = find_game(&mut current, &settings_path) else {
        return;
    };

    if steam::is_running(steam::GAME_FILE) {
        let has_closed = wait_for_game_to_close(
            &version_line(&installed_version()),
            "Close the game. It will start again with the SFTools extension right after.",
        );

        dialog::close();

        if !has_closed {
            return;
        }
    }

    let version = update::read_installed_version(&folder).unwrap_or_default();
    let is_bad = current.failed.as_deref() == Some(version.as_str());
    let library = pick_extension(&folder, is_bad);

    let Some(started) = launch::start(&game, library.as_deref()) else {
        tell(
            "Shakes & Fidget did not start",
            &format!(
                "The game could not be started from {}.",
                game.join(steam::GAME_FILE).display()
            ),
        );

        return;
    };

    if library.is_some() && !started.is_extension_loaded {
        tell(
            "Extension could not be loaded",
            "The game started without the SFTools extension. To try again, close the game and use the Shakes & Fidget (SFTools) shortcut.",
        );
    }

    let has_previous = folder.join(update::PREVIOUS_EXTENSION_FILE).is_file();

    if started.is_extension_loaded
        && !is_bad
        && has_previous
        && launch::did_crash_early(started.process)
    {
        current.failed = Some(version);
        settings::write(&settings_path, &current);
    }
}
