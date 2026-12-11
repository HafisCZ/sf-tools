use std::fs;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::ptr::{null, null_mut};

use steam_shared::{
    data_folder, wide, EXTENSION_LOG_FILE, EXTENSION_SETTINGS_FILE, LAUNCHER_SETTINGS_FILE,
};
use windows_sys::Win32::System::Registry::{
    RegCloseKey, RegCreateKeyExW, RegDeleteTreeW, RegSetValueExW, HKEY, HKEY_CURRENT_USER,
    KEY_WRITE, REG_DWORD, REG_OPTION_NON_VOLATILE, REG_SZ,
};
use windows_sys::Win32::System::Threading::CREATE_NO_WINDOW;

use super::dialog::{self, Button, Dialog, CLOSE};
use super::release::{EXTENSION_FILE, LAUNCHER_FILE};
use super::steam::{self, GAME_FILE};
use super::{
    install_folder, installed_version, shell, update, version_line, wait_for_game_to_close, NAME,
};

const UNINSTALL_KEY: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\SFTools";
const SHORTCUT_FILE: &str = "SFTools.lnk";
const SHORTCUT_TEXT: &str = "Starts Shakes & Fidget with the SFTools extension";

pub fn is_installed_copy() -> bool {
    let Ok(program) = std::env::current_exe() else {
        return false;
    };

    program.parent().is_some_and(|folder| {
        folder
            .to_string_lossy()
            .eq_ignore_ascii_case(&install_folder().to_string_lossy())
    })
}

unsafe fn set_text(key: HKEY, name: &str, value: &str) {
    let data = wide(value);

    RegSetValueExW(
        key,
        wide(name).as_ptr(),
        0,
        REG_SZ,
        data.as_ptr() as *const u8,
        (data.len() * 2) as u32,
    );
}

unsafe fn set_number(key: HKEY, name: &str, value: u32) {
    RegSetValueExW(
        key,
        wide(name).as_ptr(),
        0,
        REG_DWORD,
        &value as *const u32 as *const u8,
        4,
    );
}

fn write_uninstall_entry(folder: &Path, version: &str) {
    let program = folder.join(LAUNCHER_FILE).display().to_string();
    let size: u64 = fs::read_dir(folder)
        .map(|entries| {
            entries
                .flatten()
                .filter_map(|entry| entry.metadata().ok())
                .map(|metadata| metadata.len())
                .sum()
        })
        .unwrap_or(0);

    unsafe {
        let mut key: HKEY = null_mut();

        let status = RegCreateKeyExW(
            HKEY_CURRENT_USER,
            wide(UNINSTALL_KEY).as_ptr(),
            0,
            null(),
            REG_OPTION_NON_VOLATILE,
            KEY_WRITE,
            null(),
            &mut key,
            null_mut(),
        );
        if status != 0 {
            return;
        }

        set_text(key, "DisplayName", NAME);
        set_text(key, "DisplayVersion", version);
        set_text(key, "Publisher", "SFTools");
        set_text(key, "DisplayIcon", &format!("{program},0"));
        set_text(key, "UninstallString", &format!("\"{program}\" /uninstall"));
        set_text(key, "InstallLocation", &folder.display().to_string());
        set_number(key, "NoModify", 1);
        set_number(key, "NoRepair", 1);
        set_number(key, "EstimatedSize", (size / 1024) as u32);

        RegCloseKey(key);
    }
}

const INSTALL: Button = Button {
    id: 100,
    label: "Install",
};
const TRY_AGAIN: Button = Button {
    id: 101,
    label: "Try again",
};
const START: Button = Button {
    id: 102,
    label: "Start the game",
};

fn download_with_retries(info: &str) -> Option<update::Downloaded> {
    loop {
        let result = dialog::run_with_progress(
            &Dialog {
                heading: "Installing SFTools extension",
                info,
                text: "Downloading the SFTools extension from GitHub.",
                buttons: &[INSTALL],
                are_buttons_disabled: true,
                has_cancel: true,
                ..Default::default()
            },
            |progress| {
                let fetched = update::fetch_release(Some(15_000))?;

                update::download_files(fetched, &[EXTENSION_FILE, LAUNCHER_FILE], progress)
            },
        )?;

        if result.is_some() {
            return result;
        }

        let answer = dialog::ask(&Dialog {
            heading: "Download failed",
            info,
            text: "The SFTools extension could not be downloaded from GitHub. Check your internet connection and try again.",
            buttons: &[TRY_AGAIN],
            has_cancel: true,
            ..Default::default()
        });

        if answer.button != TRY_AGAIN.id {
            return None;
        }
    }
}

fn run_install() -> Option<PathBuf> {
    let info = version_line(env!("CARGO_PKG_VERSION"));

    let answer = dialog::ask(&Dialog {
        heading: "Install SFTools extension?",
        info: &info,
        text: "The SFTools extension adds a penguin button to Shakes & Fidget on Steam. Click it in the game to open SFTools with your character already loaded. To use the extension, start the game with the SFTools shortcut instead of the Play button in Steam.",
        buttons: &[INSTALL],
        has_cancel: true,
        checkbox: Some("Add a desktop shortcut"),
        is_checked: true,
        ..Default::default()
    });

    if answer.button != INSTALL.id {
        return None;
    }

    if steam::is_running(GAME_FILE)
        && !wait_for_game_to_close(
            &info,
            "Close the game to continue installing the SFTools extension.",
        )
    {
        return None;
    }

    let downloaded = download_with_retries(&info)?;
    let folder = install_folder();

    if update::write_files(&folder, &downloaded).is_err() {
        dialog::ask(&Dialog {
            heading: "Installation failed",
            info: &info,
            text: &format!(
                "The SFTools extension could not be saved to {}.",
                folder.display()
            ),
            buttons: &[CLOSE],
            ..Default::default()
        });

        return None;
    }

    let program = folder.join(LAUNCHER_FILE);

    if let Some(programs) = shell::programs_folder() {
        shell::create_shortcut(&programs.join(SHORTCUT_FILE), &program, SHORTCUT_TEXT);
    }

    if answer.is_checked {
        if let Some(desktop) = shell::desktop_folder() {
            shell::create_shortcut(&desktop.join(SHORTCUT_FILE), &program, SHORTCUT_TEXT);
        }
    }

    write_uninstall_entry(&folder, &downloaded.fetched.release.version);

    let shortcut_place = if answer.is_checked {
        "on your desktop or in the Start menu"
    } else {
        "in the Start menu"
    };

    let done = dialog::ask(&Dialog {
        heading: "SFTools extension installed",
        info: &version_line(&downloaded.fetched.release.version),
        text: &format!("Start the game with the SFTools shortcut {shortcut_place}. The Play button in Steam starts it without the extension."),
        buttons: &[START, CLOSE],
        ..Default::default()
    });

    (done.button == START.id).then_some(program)
}

pub fn install() {
    let program = run_install();

    dialog::close();

    if let Some(program) = program {
        let _ = Command::new(program).spawn();
    }
}

const UNINSTALL: Button = Button {
    id: 104,
    label: "Uninstall",
};

fn run_uninstall() -> bool {
    let info = version_line(&installed_version());

    let answer = dialog::ask(&Dialog {
        heading: "Uninstall SFTools extension?",
        info: &info,
        text: "This removes the SFTools extension and its shortcuts from your computer. Shakes & Fidget itself is not changed.",
        buttons: &[UNINSTALL],
        has_cancel: true,
        checkbox: Some("Also delete the extension settings"),
        ..Default::default()
    });

    if answer.button != UNINSTALL.id {
        return false;
    }

    if steam::is_running(GAME_FILE)
        && !wait_for_game_to_close(
            &info,
            "Close the game to continue uninstalling the SFTools extension.",
        )
    {
        return false;
    }

    for folder in [shell::programs_folder(), shell::desktop_folder()]
        .into_iter()
        .flatten()
    {
        let _ = fs::remove_file(folder.join(SHORTCUT_FILE));
    }

    unsafe {
        RegDeleteTreeW(HKEY_CURRENT_USER, wide(UNINSTALL_KEY).as_ptr());
    }

    let folder = install_folder();
    let program = std::env::current_exe().ok();

    for entry in fs::read_dir(&folder).into_iter().flatten().flatten() {
        if Some(entry.path()) != program {
            let _ = fs::remove_file(entry.path());
        }
    }

    if answer.is_checked {
        let data = data_folder();

        for file in [
            EXTENSION_SETTINGS_FILE,
            EXTENSION_LOG_FILE,
            LAUNCHER_SETTINGS_FILE,
        ] {
            let _ = fs::remove_file(data.join(file));
        }

        let _ = fs::remove_dir(&data);
    }

    dialog::ask(&Dialog {
        heading: "SFTools extension uninstalled",
        info: &info,
        text: "You can start Shakes & Fidget from Steam as usual.",
        buttons: &[CLOSE],
        ..Default::default()
    });

    true
}

pub fn uninstall() {
    let is_removed = run_uninstall();

    dialog::close();

    if !is_removed {
        return;
    }

    // A running exe cannot delete itself, so cmd removes the folder a moment later
    let _ = Command::new("cmd.exe")
        .raw_arg(format!(
            "/c ping -n 3 127.0.0.1 > NUL & rmdir /s /q \"{}\"",
            install_folder().display()
        ))
        .creation_flags(CREATE_NO_WINDOW)
        .spawn();
}
