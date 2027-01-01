# Iris narration

The helper speaks English with Kokoro’s published `af_heart` American English preset. The Mac runs synthesis locally on its CPU. The model stays loaded until the input pipe closes. The helper has no network calls, microphone access, speaker playback, voice selection, cloning or training. It sends audio to the caller without saving questions or audio files.

## Local use

From the project directory, start the helper once.

```sh
.venv-tts/bin/python -I -u server/voice/speak.py
```

Send one UTF-8 JSON object per line. The optional speed defaults to 1.0.

```json
{"text":"The robot is carrying a glass filter to the optical reader. At 635 nanometers, 10.06% of the light passed through.","speed":1.0}
```

Read one JSON line per request, in order. Decode the `wav` field as standard base64 to obtain a complete WAV file with a mono 24,000 Hz, signed 16-bit PCM track. An empty field, `{"wav":""}`, indicates failure. On an initialization failure, stderr receives a generic diagnostic. The helper never prints input text. Close stdin to stop.

For a short listening check, this command saves a fresh sample.

```sh
mkdir -p .work/tts
printf '%s\n' '{"text":"The filter is back in its stand."}' |
  .venv-tts/bin/python -I -u server/voice/speak.py |
  .venv-tts/bin/python -I -c 'import base64,json,sys; sys.stdout.buffer.write(base64.b64decode(json.load(sys.stdin)["wav"]))' > .work/tts/check.wav
```

## Input limits and timing

Use 1–640 characters of plain English. The allowed speed range is 0.6–1.6. For film, start near 1.0 and time the actual WAV before placing it in the edit. The model’s duration response is approximate. Normal text is split into short, punctuation-aware passages before synthesis. A line longer than 16 KiB, an unusually large phonetic expansion or an unbroken token that cannot fit a passage can fail. The guide expands common units and initialisms. Proper names and unfamiliar abbreviations may still need a pronunciation check. The ivacaftor pronunciation follows [MedlinePlus](https://medlineplus.gov/druginfo/meds/a612012.html).

On the development Mac, a 9.29-second optical sample took about 1.28 seconds including startup. At speed 1.26 the same sentence pair lasted 7.90 seconds. A 640-character test took 5.95 seconds for 55.25 seconds of audio. The tests verified PCM format, empty responses to malformed requests, recovery on the next line, speed bounds and clean exit on EOF. Listening checks covered numbers, units, years, API, NIST, the archive terminology and keyboard shortcuts. Timings depend on CPU load. The helper emits each clip when synthesis finishes.

## Source and licenses

- The [Hexgrad Kokoro 82M model card](https://huggingface.co/hexgrad/Kokoro-82M) and [voice list](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md) identify the original model and preset. The [ONNX Community v1.0 export](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) supplies the full-precision network and raw voice vector under Apache-2.0. The vocabulary comes from Hexgrad’s JSON configuration. No repository code or serialized Python objects are loaded.
- The [eSpeak NG](https://github.com/espeak-ng/espeak-ng#license-information) binary used for pronunciation is GPL-3.0-or-later. The [espeakng-loader](https://github.com/thewh1teagle/espeakng-loader) wrapper is MIT. Keep the distinction in mind if packaging the helper or its binaries for distribution.
- [ONNX Runtime](https://github.com/microsoft/onnxruntime/blob/main/LICENSE) uses MIT. NumPy’s installed wheel lists BSD-3-Clause, 0BSD, MIT and CC0-1.0 components. The environment also contains FlatBuffers under Apache-2.0, protobuf under BSD-3-Clause and packaging under Apache-2.0 or BSD-2-Clause.

The virtual environment and model data stay outside the source package. If distributing dependencies, check their license texts, including [Apache-2.0 section 4](https://www.apache.org/licenses/LICENSE-2.0#redistribution) and [GPLv3](https://www.gnu.org/licenses/gpl-3.0.html), for notice and source obligations. This helper uses a fixed synthetic preset with no reference recording of any particular person.

## Recreate the environment

The following one-time setup is for a fresh environment on an Apple silicon Mac. It downloads public data files and Python wheels. The runtime needs no login, API key or network. The three model data files total about 326 MB. Only those three files are needed from the model repositories.

```sh
uv venv --python 3.12 .venv-tts
uv pip install --only-binary :all: --python .venv-tts/bin/python \
  'numpy==2.6.0' 'onnxruntime==1.32.0' 'espeakng-loader==0.2.4'
uv pip check --python .venv-tts/bin/python
mkdir -p .venv-tts/weights
base="https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231"
curl -fsSL "$base/onnx/model.onnx" -o .venv-tts/weights/model.onnx
curl -fsSL "$base/voices/af_heart.bin" -o .venv-tts/weights/af_heart.bin
curl -fsSL "https://huggingface.co/hexgrad/Kokoro-82M/resolve/f3ff3571791e39611d31c381e3a41a3af07b4987/config.json" -o .venv-tts/weights/config.json
shasum -a 256 -c <<'HASHES'
8fbea51ea711f2af382e88c833d9e288c6dc82ce5e98421ea61c058ce21a34cb  .venv-tts/weights/model.onnx
d583ccff3cdca2f7fae535cb998ac07e9fcb90f09737b9a41fa2734ec44a8f0b  .venv-tts/weights/af_heart.bin
5abb01e2403b072bf03d04fde160443e209d7a0dad49a423be15196b9b43c17f  .venv-tts/weights/config.json
HASHES
```

The two large-file checksums come from the pinned ONNX export. The configuration checksum is a local digest of the pinned JSON file. Let all three checks pass before running the helper.
