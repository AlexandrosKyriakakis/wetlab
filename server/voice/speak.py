"""One private, CPU-only Kokoro voice. Each line in produces one JSON line out."""
import base64
import ctypes as ct
from io import BytesIO
import json
import math
import os
from pathlib import Path
import re
import sys
import unicodedata
import wave

RATE = 24000
WEIGHTS = Path(__file__).resolve().parents[2] / ".venv-tts" / "weights"
CHUNK = 290
FREQUENT = {
    "ADME": "eigh dee em ee", "CRO": "see ar oh",
    "Ivacaftor": "eyeva-caf-tor", "ivacaftor": "eyeva-caf-tor",
    "NIST": "Nist", "NIAID": "en eye ay eye dee", "NIH": "en eye aitch",
    "Keytruda": "key troo duh", "Kalydeco": "kuh lye deh koh",
    "F508del": "eff five oh eight dee ee el", "A2": "ay two",
    "PD-L1": "pee dee ell one", "PD-1": "pee dee one", "PD1": "pee dee one",
    "MSI-H": "em ess eye aitch", "dMMR": "dee em em ar", "CTLA-4": "see tee ell ay four",
    "KEYNOTE-177": "Keynote one seventy seven",
    "Pembrolizumab": "pem-broh-lih-zoo-mab", "pembrolizumab": "pem-broh-lih-zoo-mab",
    "W A S D": "double you, A, ess, dee", "WASD": "double you, A, ess, dee",
    "POST /evaluate": "post slash evaluate", "Moneta": "Monetta",
    "2D": "two dee", "3D": "three dee", "VX-770": "vee ex seven seventy",
    "ft²": "square feet", "m²": "square meters", "nm": "nanometers",
    "mm": "millimeters", "mL": "milliliters", "µm": "micrometers",
}
GLOSSARY = re.compile(r"(?<![A-Za-z])(?:" + "|".join(map(re.escape, FREQUENT)) + r")(?![A-Za-z])")
# Kokoro has a single token for each of these diphthongs and affricates.
IPA = {"aɪ": "I", "aʊ": "W", "eɪ": "A", "oʊ": "O", "ɔɪ": "Y",
       "tʃ": "ʧ", "dʒ": "ʤ", "g": "ɡ", "ɝ": "ɜɹ"}


def normalize(text):
    text = text.replace("100 × exp(−a × L)", "one hundred times e to the power of negative eigh times ell")
    # Speak operators before ASCII folding. Dropping "=" or ">" can
    # merge two distinct decimal values into one very different number.
    text = re.sub(r"(?<=\d)\s*g\b", " grams", text)
    text = re.sub(r"\s*°\s*C\b", " degrees Celsius", text)
    for op, phrase in ((">=", "at least"), ("<=", "at most"), ("≥", "at least"),
                       ("≤", "at most"), ("≠", "does not equal"), ("±", "plus or minus"),
                       ("=", "equals"), ("÷", "divided by")):
        text = text.replace(op, " " + phrase + " ")
    text = re.sub(r"(?<=\d)\s*>\s*(?=\d)", " is greater than ", text)
    text = re.sub(r"(?<=\d)\s*<\s*(?=\d)", " is less than ", text)
    text = re.sub(r"(?<=\d)\s*•\s*(?=\d)", ". ", text)
    text = re.sub(r"\s*[•·]\s*", ", ", text)
    text = re.sub(r"(?<![.?!])\n+", ". ", text)
    text = text.replace("NIAID / NIH", "NIAID at NIH")
    text = re.sub(r"\bcase A\b", "case eigh", text, flags=re.I)
    text = re.sub(r"\bsubtracts A from B\b", "subtracts eigh from bee", text)
    text = GLOSSARY.sub(lambda m: " " + FREQUENT[m[0]] + " ", text)
    text = re.sub(r"(?<=\d)\s*m\b", " meters", text)
    text = text.replace("×", " times ").replace("%", " percent").replace("−", " minus ")
    text = text.replace("’", "'").replace("–", " to ").replace("—", ", ").replace("…", ". ")
    text = text.replace("&", " and ").replace("+", " plus ").replace("/", " slash ")
    text = re.sub(r"(?<=\d),(?=\d{3}\b)", "", text)
    text = re.sub(r"\b19([3-9]\d)\b", r"nineteen \1", text)
    text = re.sub(r"\b20([1-9]\d)\b", r"twenty \1", text)
    # Treat only plain English as speech. Do not pass commands or markup to eSpeak.
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    text = re.sub(r"[^A-Za-z0-9.,!?;:'-]+", " ", text)
    return re.sub(r"\s+([.,!?;:])", r"\1", text).strip()


class Voice:
    def __init__(self):
        import espeakng_loader
        import numpy
        import onnxruntime as rt
        self.np = numpy
        self.lib = lib = ct.CDLL(espeakng_loader.get_library_path())
        lib.espeak_Initialize.argtypes = [ct.c_int, ct.c_int, ct.c_char_p, ct.c_int]
        lib.espeak_Initialize.restype = ct.c_int
        lib.espeak_SetVoiceByName.argtypes = [ct.c_char_p]
        lib.espeak_SetVoiceByName.restype = ct.c_int
        lib.espeak_TextToPhonemes.argtypes = [ct.POINTER(ct.c_void_p), ct.c_int, ct.c_int]
        lib.espeak_TextToPhonemes.restype = ct.c_char_p
        data = os.fsencode(Path(espeakng_loader.get_data_path()).parent)
        # AUDIO_OUTPUT_SYNCHRONOUS + espeakINITIALIZE_DONT_EXIT. No output device.
        if lib.espeak_Initialize(2, 0, data, 0x8000) <= 0 or lib.espeak_SetVoiceByName(b"en-us") != 0:
            raise RuntimeError("The pronunciation library is unavailable")
        self.vocab = json.loads((WEIGHTS / "config.json").read_text())["vocab"]
        self.styles = numpy.fromfile(WEIGHTS / "af_heart.bin", dtype="<f4").reshape(510, 1, 256)
        opts = rt.SessionOptions()
        opts.log_severity_level = 4
        opts.intra_op_num_threads = min(10, os.cpu_count() or 4)
        opts.inter_op_num_threads = 1
        opts.add_session_config_entry("session.intra_op.allow_spinning", "0")
        self.session = rt.InferenceSession(WEIGHTS / "model.onnx", opts, providers=["CPUExecutionProvider"])

    def phones(self, text):
        parts = []
        # Preserve sentence punctuation, but leave decimal numbers intact.
        for seg in re.split(r"([,!?;:]|\.(?!\d))", text):
            if seg in {",", "!", "?", ";", ":", "."}:
                parts.append(seg + " ")
            elif seg.strip():
                buf = ct.create_string_buffer(seg.strip().encode("utf-8"))
                ptr = ct.cast(buf, ct.c_void_p)
                while ptr.value:
                    old = ptr.value
                    raw = self.lib.espeak_TextToPhonemes(ct.byref(ptr), 1, 2)
                    if old == ptr.value:
                        raise ValueError("Invalid phonetic input")
                    if raw:
                        parts.append(raw.decode().strip())
        p = "".join(parts).strip()
        for old, new in IPA.items():
            p = p.replace(old, new)
        return "".join(ch for ch in p if ch in self.vocab)

    def fragment(self, p, speed):
        np = self.np
        tokens = [self.vocab[ch] for ch in p]
        inputs = {"input_ids": np.array([[0, *tokens, 0]], dtype=np.int64),
                  "style": self.styles[len(tokens)], "speed": np.array([speed], np.float32)}
        samples = self.session.run(None, inputs)[0].ravel()
        if not np.isfinite(samples).all():
            raise ValueError("Invalid signal")
        active = np.flatnonzero(np.abs(samples) > 0.0025)
        if not len(active):
            raise ValueError("Empty signal")
        samples = samples[max(0, active[0] - 1200):active[-1] + 2400].copy()
        ramp = np.linspace(0, 1, min(96, len(samples)//2), dtype=np.float32)
        samples[:len(ramp)] *= ramp
        samples[-len(ramp):] *= ramp[::-1]
        return samples

    def render(self, request):
        np = self.np
        text = request.get("text")
        speed = request.get("speed", 1.0)
        if not isinstance(text, str) or not 1 <= len(text) <= 640:
            return ""
        if type(speed) not in (int, float) or not math.isfinite(speed) or not 0.6 <= speed <= 1.6:
            return ""
        text = normalize(text)
        if not re.search("[a-zA-Z0-9]", text):
            return ""
        p = self.phones(text)
        if not 1 <= len(p) <= 2400:
            return ""
        samples = []
        for fragment in split(p):
            samples.append(self.fragment(fragment, speed))
            gap = .19 if fragment[-1] in ".!?" else .045
            samples.append(np.zeros(round(RATE * gap / speed), np.float32))
        signal = np.concatenate(samples[:-1])
        peak = np.max(np.abs(signal))
        rms = np.sqrt(np.mean(signal ** 2))
        signal *= min(1.8, .91 / peak, .105 / rms)
        out = BytesIO()
        with wave.open(out, "wb") as file:
            file.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
            file.writeframes(np.rint(signal * 32767).astype("<i2").tobytes())
        return base64.b64encode(out.getvalue()).decode("ascii")


def split(p):
    while len(p) > CHUNK:
        stop = -1
        for choices in (".!?", ",;:", " "):
            stop = max(p.rfind(c, CHUNK//3, CHUNK) for c in choices)
            if stop >= 0:
                break
        if stop < 0:
            raise ValueError("No word boundary")
        yield p[:stop+1].strip()
        p = p[stop+1:].strip()
    if p:
        yield p


def serve():
    # Keep stdout exclusively for replies, including across native imports.
    with os.fdopen(os.dup(1), "wb") as replies, open(os.devnull, "wb") as silent:
        os.dup2(silent.fileno(), 1)
        try:
            voice = Voice()
        except Exception:
            print("Iris voice unavailable. Check the local dependencies and weights.", file=sys.stderr)
            voice = None
        for line in sys.stdin.buffer:
            wav = ""
            try:
                if voice and len(line) <= 16384:
                    wav = voice.render(json.loads(line))
            except Exception:
                pass  # User input never becomes a diagnostic or traceback.
            replies.write(b'{"wav":"' + wav.encode("ascii") + b'"}\n')
            replies.flush()


if __name__ == "__main__":
    try:
        serve()
    except BrokenPipeError:
        pass
