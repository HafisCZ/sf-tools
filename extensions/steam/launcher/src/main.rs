#![cfg_attr(windows, windows_subsystem = "windows")]
#![cfg_attr(not(windows), allow(dead_code))]

mod release;
mod settings;
mod vdf;

#[cfg(windows)]
mod dialog;
#[cfg(windows)]
mod install;
#[cfg(windows)]
mod launch;
#[cfg(windows)]
mod shell;
#[cfg(windows)]
mod steam;
#[cfg(windows)]
mod update;

#[cfg(windows)]
use std::path::{Path, PathBuf};

pub const NAME: &str = "SFTools";

// Where release.json and the files of the current release are
pub fn release_url() -> String {
    // Debug builds are for local testing with the dev server, another port when it runs on one
    #[cfg(debug_assertions)]
    {
        let site =
            std::env::var("SFTOOLS_STEAM_SITE").unwrap_or("http://localhost:5173".to_string());

        format!("{site}/steam")
    }

    #[cfg(not(debug_assertions))]
    {
        "https://github.com/HafisCZ/sf-tools/releases/download/steam".to_string()
    }
}

#[cfg(windows)]
pub fn install_folder() -> PathBuf {
    PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap_or_default())
        .join("Programs")
        .join(NAME)
}

// The extension keeps its steam.txt and steam.log here too
#[cfg(windows)]
pub fn data_folder() -> PathBuf {
    PathBuf::from(std::env::var_os("APPDATA").unwrap_or_default()).join("SFTools")
}

#[cfg(windows)]
fn settings_path() -> PathBuf {
    data_folder().join("launcher.txt")
}

#[cfg(windows)]
pub fn version_line(version: &str) -> String {
    format!("Version: {version}")
}

#[cfg(windows)]
pub fn installed_version() -> String {
    update::read_installed(&install_folder())
        .map_or(env!("CARGO_PKG_VERSION").to_string(), |installed| {
            installed.version
        })
}

#[cfg(windows)]
pub fn wait_for_game_to_close(info: &str, next: &str) -> bool {
    dialog::wait_until(
        &dialog::Dialog {
            heading: "Close Shakes & Fidget",
            info,
            text: &format!("The game is running. {next}"),
            has_cancel: true,
            ..Default::default()
        },
        &|| !steam::is_running(steam::GAME_FILE),
    )
}

#[cfg(windows)]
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

#[cfg(windows)]
const CHOOSE_FOLDER: dialog::Button = dialog::Button {
    id: 105,
    label: "Choose folder",
};

#[cfg(windows)]
fn ask_for_game() -> Option<PathBuf> {
    let info = version_line(&installed_version());

    loop {
        let answer = dialog::ask(&dialog::Dialog {
            heading: "Shakes & Fidget not found",
            info: &info,
            text: "It isn't in any of your Steam libraries. Install it in Steam, or choose the folder it is installed in.",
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

#[cfg(windows)]
enum Updated {
    Restarted,
    Continue,
}

// Only an update shows a window, the new launcher carries on when it replaced this one
#[cfg(windows)]
fn run_update(folder: &Path) -> Updated {
    let Some(fetched) = update::fetch_release(Some(4_000)) else {
        return Updated::Continue;
    };

    let installed =
        update::read_installed(folder).map_or(String::new(), |installed| installed.version);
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
            heading: "Updating SFTools",
            info: &info,
            text: "The game starts as soon as the update is done.",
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

    // A new version gets a new chance after an earlier one crashed
    let path = settings_path();
    let mut current = settings::read(&path);

    current.failed = None;
    settings::write(&path, &current);

    if update::has_new_launcher(&downloaded) {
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

#[cfg(windows)]
fn start() {
    let folder = install_folder();

    let _ = std::fs::remove_file(folder.join(update::OLD_LAUNCHER_FILE));

    if let Updated::Restarted = run_update(&folder) {
        return;
    }

    if !steam::wait_for_steam() {
        tell(
            "Steam didn't start",
            "SFTools starts the game through your Steam account. Start Steam, log in and try again.",
        );

        return;
    }

    let path = settings_path();
    let mut current = settings::read(&path);

    let remembered = current
        .game
        .clone()
        .map(PathBuf::from)
        .filter(|game| game.join(steam::GAME_FILE).is_file());

    let game = match remembered.or_else(steam::find_game) {
        Some(game) => game,
        None => {
            let picked = ask_for_game();

            dialog::close();

            let Some(game) = picked else {
                return;
            };

            current.game = Some(game.display().to_string());
            settings::write(&path, &current);

            game
        }
    };

    if steam::is_running(steam::GAME_FILE) {
        let has_closed = wait_for_game_to_close(
            &version_line(&installed_version()),
            "It starts with SFTools as soon as it closes.",
        );

        dialog::close();

        if !has_closed {
            return;
        }
    }

    let version =
        update::read_installed(&folder).map_or(String::new(), |installed| installed.version);
    let is_bad = current.failed.as_deref() == Some(version.as_str());

    let current_extension = folder.join(release::EXTENSION_FILE);
    let previous_extension = folder.join(update::PREVIOUS_EXTENSION_FILE);

    // A version that crashed makes way for the previous one, or for none
    let library = if !is_bad {
        Some(current_extension)
    } else if previous_extension.is_file() {
        Some(previous_extension.clone())
    } else {
        None
    };

    let Some(started) = launch::start(&game, library.as_deref()) else {
        tell(
            "Shakes & Fidget didn't start",
            &format!(
                "Windows couldn't start {}.",
                game.join(steam::GAME_FILE).display()
            ),
        );

        return;
    };

    if library.is_some() && !started.is_extension_loaded {
        tell(
            "SFTools couldn't be added",
            "The game runs without SFTools this time.",
        );
    }

    // Only a new version is watched, the previous one is what it falls back to
    if started.is_extension_loaded
        && !is_bad
        && previous_extension.is_file()
        && launch::did_crash_early(started.process)
    {
        current.failed = Some(version);
        settings::write(&path, &current);
    }
}

#[cfg(windows)]
fn main() {
    if std::env::args().any(|argument| argument == "/uninstall") {
        install::uninstall();
    } else if install::is_installed_copy() {
        start();
    } else {
        install::install();
    }
}

#[cfg(not(windows))]
fn main() {}
