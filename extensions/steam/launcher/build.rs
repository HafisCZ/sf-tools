use std::env;
use std::fs;
use std::path::PathBuf;

fn main() {
    let directory = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap());
    let output = PathBuf::from(env::var("OUT_DIR").unwrap());
    let version = env::var("CARGO_PKG_VERSION").unwrap();

    let numbers = format!("{},0", version.replace('.', ","));

    let shortcut = directory.join("res/shortcut.ico");
    let icon = directory.join("res/sftools.ico");
    let manifest = directory.join("res/sftools.exe.manifest");

    let rc = format!(
        r#"#include <winver.h>
1 ICON "{shortcut}"
2 ICON "{icon}"
1 24 "{manifest}"
1 VERSIONINFO
FILEVERSION {numbers}
PRODUCTVERSION {numbers}
BEGIN
  BLOCK "StringFileInfo"
  BEGIN
    BLOCK "040904b0"
    BEGIN
      VALUE "CompanyName", "SFTools"
      VALUE "FileDescription", "SFTools"
      VALUE "FileVersion", "{version}"
      VALUE "InternalName", "sftools"
      VALUE "OriginalFilename", "sftools.exe"
      VALUE "ProductName", "SFTools"
      VALUE "ProductVersion", "{version}"
    END
  END
  BLOCK "VarFileInfo"
  BEGIN
    VALUE "Translation", 0x409, 1200
  END
END
"#,
        shortcut = shortcut.display().to_string().replace('\\', "/"),
        icon = icon.display().to_string().replace('\\', "/"),
        manifest = manifest.display().to_string().replace('\\', "/"),
    );

    let path = output.join("launcher.rc");

    fs::write(&path, rc).unwrap();

    println!("cargo:rerun-if-changed=res");

    embed_resource::compile(&path, embed_resource::NONE)
        .manifest_optional()
        .unwrap();
}
