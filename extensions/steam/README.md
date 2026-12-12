# SFTools Steam extension

Connects the Steam version of Shakes & Fidget to [SFTools](https://sftools.mar21.eu). It reads the game's own server responses and passes the player's character data to the SFTools tabs it opens. The extension sends no data to any server. It only downloads the list of tools and their pictures from the SFTools site picked in the penguin's menu. Windows only.

Players get it from the Microsoft Store as "Shakes & Fidget (SFTools)". There is no other installer.

## Parts

- `extension` builds `sftools.dll`, the extension that runs inside the game.
- `launcher` builds `sftools.exe`. It starts the game through Steam's own files and loads `sftools.dll` into it.
- `shared` holds the code both use (downloads, the data folder, the settings file format).
- `store` holds the Microsoft Store package manifest and its icons.

Nothing is written to the game folder. The game only gets the extension when it is started through "Shakes & Fidget (SFTools)". The Play button in Steam starts it without the extension.

The settings (`steam.txt`, `launcher.txt`) and the log (`steam.log`) are in `%APPDATA%\SFTools`.

## Build

- Install [Rust](https://rustup.rs) with the `x86_64-pc-windows-gnu` target (`rustup target add x86_64-pc-windows-gnu`) and MinGW-w64 (`mingw-w64` on Linux and WSL)
- In the repository root, run `bun run build:extension:steam`
- The output is in `extensions/steam/target/x86_64-pc-windows-gnu/debug`

## Test

Without the Store:

1. Build, then with Steam running and logged in, run `sftools.exe` from the `debug` folder in Windows. It loads the `sftools.dll` next to it.
2. A small penguin appears in the top right corner of the game. Right-click it and pick Local to use a local copy of the site. The address is the `local` line in `%APPDATA%\SFTools\steam.txt`, `http://localhost:5173` by default.
3. Click the penguin. The tools the site lists open as round buttons below or above it. Click one, a browser tab opens with the character loaded. Clicking it again brings that tab's window forward.

As a Store package, on a PC with Developer Mode switched on:

1. Run `bun run build:extension:steam:store` in WSL. It leaves the package's files in `extensions/steam/target/store`.
2. In PowerShell, run `Add-AppxPackage -Register "<repository>\extensions\steam\target\store\AppxManifest.xml"`.
3. Start "Shakes & Fidget (SFTools)" from the Start menu.
4. Remove it again with `Get-AppxPackage mar21.SFTools | Remove-AppxPackage`.

If the penguin does not appear, `%APPDATA%\SFTools\steam.log` says whether the game's functions were found.

## Code notes

- `launcher/src/app/launch.rs` starts the game paused, loads Steam's `GameOverlayRenderer64.dll` and `sftools.dll` into it and lets it run. Steam only loads its overlay early enough when it starts the game itself. The launcher also sets `SteamAppId`, `SteamGameId` and `SteamOverlayGameId` like Steam does, which the Steam login and the overlay need.
- `launcher/src/app/start.rs` copies `sftools.dll` out of the Store package into the package's own data folder first, because the game cannot load it from the package folder.
- `extension/src/hook.rs` hooks the game's web request functions only to read the text of responses from the game's `cmd.php` and `req.php`. The game's own requests and responses are not changed.
- `extension/src/game.rs` keeps only the character and guild keys listed in `KEPT_KEYS` and cuts the request URL down to the server address. The game session id is never stored or passed on.
- `extension/src/server.rs` serves the kept data on `127.0.0.1:47810` and answers only the SFTools site picked in the menu. Tool pages are opened with `?sync=127.0.0.1:47810` and read it from there.
- `extension/src/tools.rs` reads `extension.json` from the picked SFTools site when the game starts and when the picked site changes. While there is no list (reading, or it couldn't be read) the penguin is black and white, and clicking it reads the list again.
- `extension/src/penguin.rs` and `extension/src/dial.rs` draw the penguin and the tool buttons and read the mouse from the game window's messages. Only the right-click menu is a normal Windows menu.
- `extension/src/unity.rs` adds those pictures to the game's own interface (Unity), above everything the game draws and below the Steam overlay. It uses the game's own Unity classes by name.
- `extension/src/health.rs` checks at the start that everything the extension needs from the game is still there and that the hooks can be set safely. If not, the extension stays off, shows a message and writes the reason to `steam.log`. A new engine function has to be added to its `FUNCTIONS` list, a new Unity function to `check` in `unity.rs`.
- `extension/src/overlay.rs` opens a tool in the browser of the Steam overlay when "Open in Steam browser" is picked in the penguin's menu. Without a running overlay the tool opens in the normal browser.

## Release

1. Bump `version` in `Cargo.toml`.
2. Run `bun run build:extension:steam:store` in WSL. It builds the release files and packs them into `extensions/steam/target/sftools.msix`. The two Microsoft packing tools it needs are downloaded once into `extensions/steam/target/tools`, nothing is installed.
3. Upload `sftools.msix` as a new submission in Partner Center. The Store signs it and delivers the update.

The identity values in `store/AppxManifest.xml` come from Partner Center and must stay exactly as they are there.
