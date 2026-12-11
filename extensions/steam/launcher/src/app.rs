mod dialog;
mod install;
mod launch;
mod release;
mod settings;
mod shell;
mod start;
mod steam;
mod update;
mod vdf;

use std::path::PathBuf;

const NAME: &str = "SFTools";

fn release_url() -> String {
    // Debug builds download from the local dev server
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

fn install_folder() -> PathBuf {
    PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap_or_default())
        .join("Programs")
        .join(NAME)
}

fn version_line(version: &str) -> String {
    format!("Version: {version}")
}

fn installed_version() -> String {
    update::read_installed_version(&install_folder())
        .unwrap_or(env!("CARGO_PKG_VERSION").to_string())
}

fn wait_for_game_to_close(info: &str, text: &str) -> bool {
    dialog::wait_until(
        &dialog::Dialog {
            heading: "Shakes & Fidget is running",
            info,
            text,
            has_cancel: true,
            ..Default::default()
        },
        &|| !steam::is_running(steam::GAME_FILE),
    )
}

pub fn run() {
    if std::env::args().any(|argument| argument == "/uninstall") {
        install::uninstall();
    } else if install::is_installed_copy() {
        start::start();
    } else {
        install::install();
    }
}
