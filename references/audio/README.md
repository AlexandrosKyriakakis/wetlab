# Room sounds

The app plays thirteen mono WAV clips at 48 kHz. Each comes from a [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) recording on Freesound. The [audio index](index.json) gives the sample ranges, filters and gains for each edit.

| Recording | Contributor | Sounds in the room |
| --- | --- | --- |
| [Air fan](https://freesound.org/people/thaighaudio/sounds/349686/) | thaighaudio | Ventilation loop |
| [Fridge hum](https://freesound.org/people/FOSSarts/sounds/740088/) | FOSSarts | Compressor loop |
| [Wooden drawer](https://freesound.org/people/FOSSarts/sounds/740297/) | FOSSarts | Drawer opening and closing |
| [Fridge door](https://freesound.org/people/MWsfx/sounds/573696/) | MWsfx | Fridge opening and closing |
| [Switch](https://freesound.org/people/mm4wood/sounds/760624/) | mm4wood | Click |
| [Footsteps on tile](https://freesound.org/people/SpliceSound/sounds/170503/) | SpliceSound | Four alternating steps |
| [Office door](https://freesound.org/people/MWsfx/sounds/573704/) | MWsfx | Interior door opening and closing |

The fan contributor asks that the recordings stay out of generative AI training datasets. The app uses the clip for playback only.

The clips use a high-pass filter to reduce rumble. A one-second crossfade smooths each loop and short fades soften the other clips. The [room mixer](../../src/ambience.js) adjusts playback levels as you move and lowers them while Iris speaks.
