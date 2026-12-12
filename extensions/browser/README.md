# SFTools browser extension

Connects the Shakes & Fidget browser game (sfgame.net) to [SFTools](https://sftools.mar21.eu). It reads the game's own server responses and passes the player's character data to the SFTools tabs it opens. The extension sends no data to any server. It only downloads the list of tools and their pictures from the SFTools site picked in the popup.

## Build

- Install [Bun](https://bun.sh) 1.3.6
- In the repository root, run `bun install`, then `bun run build:extension:browser`
- The output is in `extensions/browser/dist`

The content scripts and the background script are bundled with Bun.build. The popup is built with Vite (Vue + Tailwind) and uses shared components from `src/library` and `src/utils`.

The source archive sent to the stores leaves out the game art in `res`, which the extension does not use, except `res/favicon.png` and the two Lato fonts the build copies.

## Test

1. Load the extension and open https://sfgame.net. Log in, or register a free account.
2. A small penguin appears in the top right corner of the game. Click it, the tools the site lists open as round buttons below or above it, each with its name beside it.
3. Click the Dungeon Simulator icon. A new tab opens at https://sftools.mar21.eu/dungeons.html?sync. It shows the character at the top and fills the simulator with it. The other icons do the same for their pages, and clicking an icon again switches to the tab that is already open.
4. Reload the game and log in again. Every open SFTools tab picks up the new data.
5. The toolbar popup turns the extension on or off and picks the SFTools site (Live, Beta, Local). Off hides the penguin and clears the stored game data.

## Code notes

- `src/hook.ts` runs in the page's main world. It wraps `window.fetch` only to clone responses from the game's `cmd.php` and `req.php` and hand them to the content script. The game's own requests and responses are not changed.
- `src/background.ts` keeps only the character and guild keys listed in `KEPT_KEYS` and cuts the request URL down to the server address. The game session id, crypto keys, mail and friends list are never stored or passed on.
- `src/tools.ts` reads `extension.json` from the picked SFTools site when the extension starts and when the picked site changes, and keeps it, so a click on the penguin opens the tools at once. The list is data only: names are set as text, pictures are downloaded and shown as `data:` images, and any page or picture address outside that site is dropped. While there is no list for the site (reading, or it couldn't be read) the penguin is black and white, and clicking it reads the list again.
- The localhost host permission is only used when "Local" is picked in the popup, for testing a local copy of the site.

## Release

Bump `version` in `manifest.json`. Once that change is on `gh-pages`, the "Release extension" workflow builds the extension and submits it to the Chrome Web Store and to Firefox Add-ons for review.
