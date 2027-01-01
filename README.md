# Wetlab

Walk through **Moneta**, a virtual wet lab in your browser. Open a cabinet, take a microscope apart, or follow a robotic arm as it moves a glass filter to a reader. Start with one screen, a mouse and a keyboard. Extra displays and an Xbox controller are optional.

[Quick start](#quick-start) · [Multiple screens](#multiple-screens) · [Controls](docs/controls.md) · [Data and sources](#data-and-sources) · [Watch the 40-second walkthrough](docs/walkthrough.mp4?raw=true)

[![Walk through the lab, see the microscope, robotic arm and incubator come apart and reassemble, then see the panoramic layout. Select to open the MP4.](docs/walkthrough.webp)](docs/walkthrough.mp4?raw=true)

[Download the walkthrough with sound](docs/walkthrough.mp4?raw=true) · 1080p MP4 · 14 MB

## Quick start

1. Install [Node.js 24](https://nodejs.org/en/download) and use a desktop browser with WebGL 2.
2. Choose **Code → Download ZIP** on GitHub and unzip the folder, or clone this repository.
3. Double-click **Start Wetlab.command** on macOS or **Start Wetlab.cmd** on Windows. On Linux, or if your system blocks the launcher, open a terminal in the folder containing `package.json`. Start the server with this command.

   ```sh
   npm start
   ```

4. Open [the lab](http://127.0.0.1:4242/) if it hasn't opened automatically. Choose **Walk with Iris** for a three-minute tour or start exploring on your own.

The first launch installs the pinned packages and builds the room. Leave the terminal open while you explore. Press **Ctrl+C** there to stop. Later visits use the same command and can run offline.

### Try it in a minute

Choose **Equipment → Robotic arm → Assembly view**. Pick **Forearm**, press **S** to see it alone and drag to rotate it. Press **S** again, then **Space** to put the arm back together. Or choose **Glass replay** from the entrance to watch a 52-second simulation.

| Action | Keyboard and mouse | Xbox controller |
| --- | --- | --- |
| Walk | W A S D | Left stick |
| Look around | Drag or arrow keys | Right stick |
| Use or inspect | Click or E | A |
| Go back | Escape | B |
| Find equipment | Equipment | D-pad left |
| Ask Iris | I | Y |

**Using a controller?** Connect it to your computer by USB or Bluetooth. Focus the lab window, tap and release **A**, then press **D-pad right** for the menu. No Xbox console is needed. See the [illustrated controls guide](docs/controls.md) for shortcuts and vibration settings.

## Multiple screens

[Open screen setup](http://127.0.0.1:4242/screens.html) while Wetlab is running. Use extended displays on **one computer** with the same browser profile.

1. Choose **Side by side** and enter the number of screens, or choose **Three across + laptop below** for the desk layout in the video.
2. Open the highlighted **Controls** window first. Return to the setup page to open each remaining window. Move them into position and maximize them. Keep every window visible.
3. Focus **Controls** and press **P** to check connections and alignment. Use similar window proportions across the row. In the desk layout, **B** switches the lower display to the guide.

[See the setup page](docs/displays.png) · If you close one window, reopen it from the same setup page. Each display renders its own view, so the practical limit depends on your browser and GPU.

## Need help?

- **The room runs slowly.** Try [Fast mode](http://127.0.0.1:4242/?lite), enable browser graphics acceleration, or press **P** and choose **Smooth** in a multi-screen session.
- **The controller doesn't respond.** Click the controls window, release the sticks and press **F8** to check the connection. Keyboard and mouse work at any time.
- **The port is busy.** Stop the other copy, or set `PORT` before running `npm start` and use the addresses printed in the terminal.
- **A package is missing after an update.** Run `npm ci` and then `npm start`. Check `node --version` if startup fails. The minimum supported version is 22.15.

## Data and sources

[Browse all 291 citations](references/SOURCES.md) or [open the searchable CSV](references/catalog.csv). In the lab, choose **Sources** and search for a publisher or source ID. Each entry explains what the source contributed and where to find it.

- Compare [285 glass filter readings](references/optics/measurements.csv) with the [original NIST tables](references/optics/NIST-SP260-116-Tables10abc.pdf).
- Explore [61 water absorption measurements](references/water/absorption.json) or trace the [published trial summaries](references/oncology/README.md) back to their reports.
- See how the [room plan](references/rooms/README.md), [instrument dimensions](references/instruments/README.md) and [arm meshes](references/robot/README.md) shaped the model.

The [source library](references/README.md) explains which files are included and how to check them. Some photographs and manual excerpts are available through publisher links.

## What stays local

The server listens on `127.0.0.1`. It stores run history, study reports and writing under `.runtime/`, which Git ignores. The browser also keeps settings and draft recovery data. Keep those files and personal exports private. Anyone using the same local session can access its saved work.

The tour includes prepared narration. You can type questions for Iris without an account or API key. Optional [voice synthesis](server/voice/README.md), [question matching](server/semantic/README.md) and microphone dictation use separate local models. The app links out to publishers when you choose an external source.

This is an educational simulation built from public references. It has no connection to physical instruments or patient records.

[Project guide](docs/development.md) · [Source library](references/README.md) · [Credits and asset licenses](docs/CREDITS.md)
