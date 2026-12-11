# SFTools Steam extension

Connects the Steam version of Shakes & Fidget to [SFTools](https://sftools.mar21.eu). It reads the game's own server responses and passes the player's character data to the SFTools tabs it opens. The extension sends no data to any server. It only downloads the list of tools and their pictures from the SFTools site picked in the penguin's menu. Windows only.

## Parts

- `extension` builds `sftools.dll`, the extension that runs inside the game.
- `launcher` builds `sftools.exe`. The same file installs, updates, starts the game with the extension, and uninstalls. Outside the install folder it runs as the installer, inside it starts the game, and with `/uninstall` it uninstalls.
- `shared` holds the code both use (downloads, the data folder, the settings file format).

Nothing is written to the game folder. The game only gets the extension when it is started through the "Shakes & Fidget (SFTools)" shortcut. The Play button in Steam starts it without the extension.

Files on the player's computer:

- `%LOCALAPPDATA%\Programs\SFTools` holds `sftools.exe`, `sftools.dll` and `release.json`
- `%APPDATA%\SFTools` holds the settings (`steam.txt`, `launcher.txt`) and the log (`steam.log`)

## Build

- Install [Rust](https://rustup.rs) with the `x86_64-pc-windows-gnu` target (`rustup target add x86_64-pc-windows-gnu`) and MinGW-w64 (`mingw-w64` on Linux and WSL)
- In the repository root, run `bun run build:extension:steam`
- The output is in `extensions/steam/target/x86_64-pc-windows-gnu/debug`

This is a debug build. It downloads from a local dev server instead of GitHub. Release builds are only made by the release workflow.

## Test

1. Build, then start the dev server (`bun run dev`, or `bun run dev:wsl` in WSL). It serves the debug build under `http://localhost:5173/steam/`. For another address, set `SFTOOLS_STEAM_SITE` (for example `http://localhost:5174`) before starting the exe.
2. Close the game. In Windows, run `sftools.exe` from the `debug` folder. It opens as the installer and downloads the files from the dev server.
3. With Steam running and logged in, start the game with the "Shakes & Fidget (SFTools)" shortcut. A small penguin appears in the top right corner of the game.
4. Right-click the penguin and pick Local to use the local site. The address is the `local` line in `%APPDATA%\SFTools\steam.txt`, `http://localhost:5173` by default.
5. Click the penguin. The tools the site lists open as round buttons below or above it. Click one, a browser tab opens with the character loaded. Clicking it again brings that tab's window forward.
6. Uninstall from the Windows installed apps list, or run `sftools.exe /uninstall` in the install folder.

The installed copy only updates itself when the version in `Cargo.toml` is higher than the installed one. To test a rebuild without changing the version, run `sftools.exe` from the `debug` folder again. It replaces the installed files.

If the penguin does not appear, `%APPDATA%\SFTools\steam.log` says whether the game's functions were found.

## Code notes

- `launcher/src/app/launch.rs` starts the game paused, loads `sftools.dll` into it and lets it run. It sets `SteamAppId` and `SteamGameId`, which the game needs for its Steam login.
- `extension/src/hook.rs` hooks the game's web request functions only to read the text of responses from the game's `cmd.php` and `req.php`. The game's own requests and responses are not changed.
- `extension/src/game.rs` keeps only the character keys listed in `KEPT_KEYS` and cuts the request URL down to the server address. The game session id is never stored or passed on.
- `extension/src/server.rs` serves the kept data on `127.0.0.1:47810` and answers only the SFTools site picked in the menu. Tool pages are opened with `?sync=127.0.0.1:47810` and read it from there.
- `extension/src/tools.rs` reads `extension.json` from the picked SFTools site when the game starts and when the picked site changes. While there is no list (reading, or it couldn't be read) the penguin is black and white, and clicking it reads the list again.
- `extension/src/penguin.rs` and `extension/src/dial.rs` draw the penguin and the tool buttons as windows on top of the game. They are not visible in exclusive fullscreen.
- When the game crashes in its first minute after an update, the launcher loads the previous `sftools.dll` on the next start, until a newer version is released.

## Release

Bump `version` in `Cargo.toml`. Once that change is on `gh-pages`, the "Release Steam extension" workflow builds the release and uploads `sftools.exe`, `sftools.dll` and `release.json` to the single "Steam" GitHub release. `release.json` holds the version and the size and SHA-256 of each file, which the launcher checks after every download.

Players download the installer from https://github.com/HafisCZ/sf-tools/releases/download/steam/sftools.exe. Installed copies update themselves from the same release when the game is started.
