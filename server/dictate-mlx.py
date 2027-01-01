"""Single-turn, offline MLX Whisper. Input is one Base64 line of mono s16le PCM at 16 kHz."""
import base64
from functools import lru_cache
import hashlib
import json
import os
from pathlib import Path
import sys

RATE = 16_000
MAX_BYTES = 16 * RATE * 2  # Preserve the existing server limit. The native app caps clips at 15 s.
MAX_LINE = 4 * ((MAX_BYTES + 2) // 3) + 2
WEIGHTS = Path(sys.prefix) / "weights"
VAD = WEIGHTS / "silero_vad_16k_sequence.onnx"
VAD_SHA = "b8918bcf4e9e13870dd43a6eda22ab4faaa0afcb22b9c7cd6bc85900d30cffca"
CONFIG_SHA = "b34fc29e4e11e0a25e812775dd67f4dd16fc2c8eb43d28ae25ff7d660ecb6379"


def check_installation():
    config = WEIGHTS / "config.json"
    tensors = WEIGHTS / "weights.safetensors"
    # The installation step checks the full tensor SHA-256 before enabling this worker.
    if not config.is_file() or hashlib.sha256(config.read_bytes()).hexdigest() != CONFIG_SHA:
        raise RuntimeError("Missing or unexpected local model configuration")
    if not VAD.is_file() or not tensors.is_file() or tensors.stat().st_size != 1_613_977_612:
        raise RuntimeError("Missing or incomplete local model weights")


@lru_cache(maxsize=1)
def detector():
    import onnxruntime as ort

    ort.disable_telemetry_events()
    options = ort.SessionOptions()
    options.intra_op_num_threads = options.inter_op_num_threads = 1
    options.log_severity_level = 4
    for name in ("intra_op", "inter_op"):
        options.add_session_config_entry(f"session.{name}.allow_spinning", "0")
    graph = VAD.read_bytes()
    if hashlib.sha256(graph).hexdigest() != VAD_SHA:
        raise RuntimeError("Unexpected local voice activity model")
    return ort.InferenceSession(graph, sess_options=options, providers=["CPUExecutionProvider"])


def active_audio(samples, np):
    # Reset both Silero states and the 64-sample context for every question.
    padded = np.pad(samples, (64, (-samples.size) % 512))
    windows = np.lib.stride_tricks.sliding_window_view(padded, 576)[::512]
    state = np.zeros((1, 1, 128), dtype=np.float32)
    feeds = {"input": np.ascontiguousarray(windows), "h": state, "c": state}
    probabilities = detector().run(["speech_probs"], feeds)[0]
    speech = np.flatnonzero(probabilities >= 0.5)
    if speech.size < 4:
        return None
    # Keep 300 ms around the first and last voiced frame, preserving pauses.
    return samples[max(0, speech[0]*512 - 4800):(speech[-1]+1)*512 + 4800]


def recognize(line, np):
    raw = base64.b64decode(line.rstrip(b"\r\n"), validate=True)
    if not 3200 < len(raw) <= MAX_BYTES or len(raw) % 2:
        return ""
    samples = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0
    samples -= samples.mean()
    if np.sqrt(np.mean(samples * samples)) <= 0.0007:
        return ""
    samples = active_audio(samples, np)
    if samples is None:
        return ""

    import mlx.core as mx
    import mlx_whisper

    if not mx.metal.is_available():
        raise RuntimeError("MLX Metal is unavailable")
    mx.set_cache_limit(128 * 1024 * 1024)
    # mlx-whisper caches this one model across calls. No prompt or prior audio is reused.
    result = mlx_whisper.transcribe(
        samples, path_or_hf_repo=str(WEIGHTS), task="transcribe", language="en",
        temperature=0.0, condition_on_previous_text=False, without_timestamps=True,
        sample_len=96, fp16=True, verbose=None,
    )
    return " ".join(
        segment["text"].strip() for segment in result["segments"]
        if segment["no_speech_prob"] < 0.75 and segment["avg_logprob"] >= -1.0
        and segment["compression_ratio"] <= 2.4
    ).strip()[:420]


def serve():
    # Keep native framework diagnostics and arbitrary input out of both output channels.
    with os.fdopen(os.dup(1), "wb") as replies, open(os.devnull, "wb") as silent:
        os.dup2(silent.fileno(), 1)
        os.dup2(silent.fileno(), 2)
        os.environ.update(HF_HUB_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1",
                          HF_HUB_DISABLE_IMPLICIT_TOKEN="1", TRANSFORMERS_OFFLINE="1",
                          DO_NOT_TRACK="1", TOKENIZERS_PARALLELISM="false")
        check_installation()
        import numpy as np
        stream = sys.stdin.buffer
        while line := stream.readline(MAX_LINE + 1):
            text = ""
            if len(line) > MAX_LINE:
                while line and not line.endswith(b"\n"):
                    line = stream.readline(MAX_LINE + 1)
            else:
                try:
                    text = recognize(line, np)
                except Exception:
                    pass
            replies.write(json.dumps({"text": text}, separators=(",", ":")).encode() + b"\n")
            replies.flush()
            del line, text


if __name__ == "__main__":
    try:
        serve()
    except BrokenPipeError:
        pass
