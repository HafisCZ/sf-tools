# SFTools Steam extension

Connects the Steam version of Shakes & Fidget to [SFTools](https://sftools.mar21.eu). It reads the game's own server responses and passes the player's character data to the SFTools pages it opens over the game or in the browser. The extension sends no data to any server. Windows only.

Players get it from the Microsoft Store as "Shakes & Fidget (SFTools)". There is no other installer.

## Parts

- `extension` builds `sftools.dll`, the extension that runs inside the game.
- `launcher` builds `sftools.exe`. It starts the game through Steam's own files and loads `sftools.dll` into it.
- `shared` holds the code both use (the data folder, the settings file format).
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
2. A small penguin appears in the top right corner of the game. Right-click it and pick Local to use a local copy of the site on `http://localhost:5173`.
3. Click the penguin. The SFTools index opens in a panel over the dimmed game, with the character at the top. Pick a tool there, type and scroll. The X in the top right corner or a click on the dimmed game closes the panel, the page keeps running and opens again as it was. Links to other sites open in the normal browser. The button next to the X shrinks the panel into a small window over the game, which stays usable. Drag the window by its bar, resize it by its bottom right corner, enlarge it again or close it with the buttons in the bar. A click on the penguin closes it too. The penguin opens the panel in the size used last, also after a game restart. F2 opens and closes it like a click on the penguin, also while you type in the panel.
4. Right-click the penguin and untick "Open tools in the game". A click on the penguin then brings the SFTools browser window forward, or opens the index in the browser when there is none, and so does F2. "Toggle with F2" in the same menu turns the F2 key off.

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
- `extension/src/state.rs` holds the save and the Tally recording in memory. Each has its own version, so the server only sends the one that changed.
- `extension/src/server.rs` serves the kept data on `127.0.0.1:47810` and answers only the SFTools site picked in the menu. Tool pages are opened with `?sync=127.0.0.1:47810` and read it from there. The Tally page starts and ends its recording there too.
- `extension/src/tally.rs` records the changes of every character that logs in while a tally runs. The recording holds the same keys as the save, stays in memory and is gone when the tally ends, the extension is turned off or the game closes. The penguin shows a parchment while it runs.
- `extension/src/penguin.rs` draws the penguin and reads the mouse from the game window's messages. Only the right-click menu is a normal Windows menu.
- `extension/src/browser.rs` runs the SFTools page in Steam's own browser (ISteamHTMLSurface) on a second connection to Steam, so the game's own callback reading never sees its callbacks. Steam hands over the page as pixels and takes the mouse and keys from the extension.
- `extension/src/panel.rs` shows that page over the game, large over the dimmed game or in a small window. While the large panel is open, the game gets no mouse or keys, they go to the page, and Windows' own cursors replace the game's. The small window only gets the mouse that is on it, and the keys when it was clicked last.
- `extension/src/unity.rs` adds these pictures to the game's own interface (Unity), above everything the game draws and below the Steam overlay. It uses the game's own Unity classes by name. The page picture is filled through three engine functions the game's own code never calls (Texture2D reinitialize, raw data load and apply), so they are reached directly.
- `extension/src/health.rs` checks at the start that everything the extension needs from the game is still there and that the hooks can be set safely. If not, the extension stays off, shows a message and writes the reason to `steam.log`. A new engine function has to be added to its `FUNCTIONS` list, a new Unity function to `check` in `unity.rs`. The panel's own functions (Steam's browser, the three texture functions) are checked when it first opens. If one is missing, only the panel stays off and the penguin opens the tools in the browser.
- `extension/src/overlay.rs` tells whether the Steam overlay is open. The panel and the penguin leave the mouse to it then.

## Release

1. Bump `version` in `Cargo.toml`.
2. Run `bun run build:extension:steam:store` in WSL. It builds the release files and packs them into `extensions/steam/target/sftools.msix`. The two Microsoft packing tools it needs are downloaded once into `extensions/steam/target/tools`, nothing is installed.
3. Upload `sftools.msix` as a new submission in Partner Center. The Store signs it and delivers the update.

The identity values in `store/AppxManifest.xml` come from Partner Center and must stay exactly as they are there.
