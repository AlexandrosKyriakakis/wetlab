# Running and testing Wetlab

[Back to the quick start](../README.md#quick-start)

Node.js 24 is the recommended runtime. The server uses Node’s built-in SQLite support. The web client uses Three.js and bundles fonts and icons locally.

| Command | What it does |
| --- | --- |
| `npm start` | Installs the locked dependencies if the folder is new, builds the client and starts the server |
| `npm start -- --open` | Starts the lab and opens the browser |
| `npm ci` | Reinstalls dependencies from the lockfile |
| `npm run build` | Rebuilds the client and copies its static assets to `dist/` |
| `npm run sources:check` | Verifies the source indexes, file sizes, checksums, CSV and linked catalog offline |
| `npm test` | Runs unit and local server tests, skipping optional model checks when unavailable |
| `npm run test:browser` | Builds the lab, then checks keyboard, mouse, simulated controller input, the screen launcher and synchronized views |

For browser checks, run `npx playwright install chromium` once. Set `CHROMIUM_PATH` to an existing Chromium executable to use it instead. Browser tests use temporary sessions. A computer with limited graphics memory may struggle with five simultaneous views.

## Project map

- [Room and exhibits](../src/scene/) contain the 3D geometry, lighting and object interactions.
- [Screen setup](../src/setup/) opens one window per display. The [panorama code](../src/panorama/) synchronizes the camera and inputs through a browser BroadcastChannel. The lead window is in the middle, or just left of the middle for even counts.
- [Gamepad input](../src/controller/) translates standard browser gamepad events into actions.
- [Visitor interface](../src/ui/) and [guided visit](../src/visit/) provide equipment views, tours and reading tools.
- [Server](../server.mjs) serves local assets and the [session APIs](../server/). Use `LAB_DATA` to put saved work in a different private directory outside the checkout.
- [References](../references/) contain source records and selected assets. Published sources that are linked only have an empty `local` field.

## Optional local speech

Typing questions and playing recorded guidance need no extra setup. On an Apple silicon Mac with Homebrew Python 3.12, uv and zsh, [the dictation installer](../server/voice/metal/prepare.sh) can download the pinned speech recognition model and its dependencies. Run `zsh server/voice/metal/prepare.sh` from the repository root, then restart Wetlab. Press **V** to ask a question. Microphone access is requested when you start speaking. The [narration helper](../server/voice/README.md) and [semantic matching helper](../server/semantic/README.md) are independent options.

## Before sharing changes

Review `git status` and the staged diff. Leave out run data, journal exports, recordings, virtual environments, local paths and credentials. Check media metadata as well as visible content. Retain the [asset credits](CREDITS.md) and license notices.
