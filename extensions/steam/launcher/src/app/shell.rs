use std::path::{Path, PathBuf};

use windows::core::{Interface, HSTRING};
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoTaskMemFree, IPersistFile, CLSCTX_INPROC_SERVER,
    COINIT_APARTMENTTHREADED,
};
use windows::Win32::UI::Shell::{
    FOLDERID_Desktop, FOLDERID_Programs, FileOpenDialog, IFileOpenDialog, IShellLinkW,
    SHChangeNotify, SHGetKnownFolderPath, ShellLink, FOS_PICKFOLDERS, KF_FLAG_DEFAULT,
    SHCNE_ASSOCCHANGED, SHCNF_IDLIST, SIGDN_FILESYSPATH,
};

// Windows keeps the old icon of a replaced exe until it is told to read icons again
pub fn refresh_icons() {
    unsafe {
        SHChangeNotify(SHCNE_ASSOCCHANGED, SHCNF_IDLIST, None, None);
    }
}

fn start_com() {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
    }
}

fn known_folder(id: &windows::core::GUID) -> Option<PathBuf> {
    unsafe {
        let path = SHGetKnownFolderPath(id, KF_FLAG_DEFAULT, None).ok()?;
        let text = path.to_string().ok();

        CoTaskMemFree(Some(path.0 as *const _));

        text.map(PathBuf::from)
    }
}

pub fn desktop_folder() -> Option<PathBuf> {
    known_folder(&FOLDERID_Desktop)
}

pub fn programs_folder() -> Option<PathBuf> {
    known_folder(&FOLDERID_Programs)
}

pub fn create_shortcut(link: &Path, target: &Path, description: &str) -> bool {
    start_com();

    let result: windows::core::Result<()> = unsafe {
        (|| {
            let shortcut: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER)?;

            shortcut.SetPath(&HSTRING::from(target.as_os_str()))?;
            shortcut.SetDescription(&HSTRING::from(description))?;

            if let Some(folder) = target.parent() {
                shortcut.SetWorkingDirectory(&HSTRING::from(folder.as_os_str()))?;
            }

            shortcut
                .cast::<IPersistFile>()?
                .Save(&HSTRING::from(link.as_os_str()), true)
        })()
    };

    result.is_ok()
}

pub fn pick_folder(title: &str) -> Option<PathBuf> {
    start_com();

    unsafe {
        let dialog: IFileOpenDialog =
            CoCreateInstance(&FileOpenDialog, None, CLSCTX_INPROC_SERVER).ok()?;

        dialog
            .SetOptions(dialog.GetOptions().ok()? | FOS_PICKFOLDERS)
            .ok()?;
        dialog.SetTitle(&HSTRING::from(title)).ok()?;
        dialog.Show(None).ok()?;

        let path = dialog
            .GetResult()
            .ok()?
            .GetDisplayName(SIGDN_FILESYSPATH)
            .ok()?;
        let text = path.to_string().ok();

        CoTaskMemFree(Some(path.0 as *const _));

        text.map(PathBuf::from)
    }
}
