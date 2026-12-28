# SFTools browser extension

Connects the Shakes & Fidget browser game (sfgame.net) to [SFTools](https://sftools.mar21.eu). It reads the game's own server responses and passes the player's character data to the SFTools pages it opens over the game or in tabs. The extension sends no data to any server.

## Build

- Install [Bun](https://bun.sh) 1.3.6
- In the repository root, run `bun install`, then `bun run build:extension:browser`
- The output is in `extensions/browser/dist`

The content scripts and the background script are bundled with Bun.build. The popup is built with Vite (Vue + Tailwind) and uses shared components from `src/library` and `src/utils`.

The source archive sent to the stores leaves out the game art in `res`, which the extension does not use, except `res/favicon.png` and the two Lato fonts the build copies.

## Test

1. Load the extension and open https://sfgame.net. Log in, or register a free account.
2. A small penguin appears in the top right corner of the game.
3. Click the penguin. https://sftools.mar21.eu/index.html?sync opens in a panel over the dimmed game, with the character at the top. Open the Dungeon Simulator there, it fills the simulator with the character. The SFTools title leads back to the index, and links to other sites open in a new tab.
4. The X on the panel's corner or a click on the dimmed game closes the panel. The page keeps running and opens again as it was. The button next to the X shrinks the panel into a small window over the game, which stays usable. Drag the window by its bar, resize it by its bottom right corner, enlarge it again or close it with the buttons in the bar. A click on the penguin closes it too. The penguin opens the panel in the size used last, also after a game reload. F2 opens and closes it like a click on the penguin, also while you type in the panel.
5. Reload the game and log in again. Every open SFTools page picks up the new data.
6. The toolbar popup turns the extension on or off, picks the SFTools site (Live, Beta, Local) and switches "Open tools in the game" off. Then the penguin switches to the synced SFTools tab used last, or opens the index with sync in a new tab when there is none, and so does F2. "Toggle with F2" turns the F2 key off. Off hides the penguin and clears the stored game data. Turning the extension or the panel off or picking another site closes the page in the panel.

## Code notes

- `src/hook.ts` runs in the page's main world. It wraps `window.fetch` only to clone responses from the game's `cmd.php` and `req.php` and hand them to the content script. The game's own requests and responses are not changed.
- `src/games.ts` keeps only the character and guild keys listed in `KEPT_KEYS` and cuts the request URL down to the server address. The game session id, crypto keys, mail and friends list are never stored or passed on. Every game tab has its own save. A page in the panel gets the save of the game around it, SFTools tabs get the one updated last.
- `src/tally.ts` records the changes of every open character while a tally runs. SFTools starts and ends it on its Tally page. The recording holds the same keys as the saves, stays in session storage and is deleted when the tally ends, the extension is turned off or the browser closes. The penguin shows a parchment while it runs.
- `src/panel.ts` shows the SFTools index in a frame inside the game page. The panel sits in the browser's top layer, because the game adds bars with the highest z-index after it. It stays open there and is only made invisible, since a hidden popover would also hide the frame and change its size. The small window is the same panel with other styles. The frame never moves in the document, because that would load its page again. `src/game.ts` keeps the mouse over the panel and the penguin from the game, which listens on the whole window. `synchronization.js` runs in all frames, and the background script checks the address of the page itself, not of its tab. Pages in the panel have their own saved data, separate from SFTools tabs, because browsers keep the storage of embedded pages apart.
- The localhost host permission is only used when "Local" is picked in the popup, for testing a local copy of the site on `http://localhost:5173`.

## Release

Bump `version` in `manifest.json`. Once that change is on `gh-pages`, the "Release extension" workflow builds the extension and submits it to the Chrome Web Store and to Firefox Add-ons for review.
