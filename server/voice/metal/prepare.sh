#!/bin/zsh
# Reproducible project-local Apple silicon dictation environment.
set -eu
cd "${0:A:h:h:h:h}"
offline=0
case "${1:-}" in
    --offline) export UV_OFFLINE=1; offline=1;;
    "") ;;
    *) echo 'usage: zsh prepare.sh [--offline]' >&2; exit 2;;
esac
[[ "$(uname -m)" == arm64 ]] || { echo 'Apple Silicon required' >&2; exit 1; }
if [[ ! -d .venv-voice-mlx ]]; then
    (( ! offline )) || { print -ru2 "Install the local model environment before verifying.";exit 1; }
    uv venv --python /opt/homebrew/opt/python@3.12/bin/python3.12 --no-project .venv-voice-mlx
fi
[[ -f .venv-voice-mlx/pyvenv.cfg && ! -L .venv-voice-mlx ]] || { echo 'Private .venv-voice-mlx required' >&2; exit 1; }
if (( ! offline ));then
uv pip install --python .venv-voice-mlx/bin/python --default-index https://pypi.org/simple \
    --only-binary=:all: --require-hashes -r server/voice-mlx-requirements.lock
fi
uv pip check --python .venv-voice-mlx/bin/python
mkdir -p .venv-voice-mlx/weights
[[ ! -L .venv-voice-mlx/weights ]] || exit 1
mlx='https://huggingface.co/mlx-community/whisper-large-v3-turbo/resolve/a4aaeec0636e6fef84abdcbe3544cb2bf7e9f6fb'
vad='https://raw.githubusercontent.com/snakers4/silero-vad/446da2ad95fc90d67a3b12e12ea3f5410b9b3ec4/src/silero_vad/data'
function iris_check_weight() {
    .venv-voice-mlx/bin/python -IB - "$1" "$2" <<'PY'
import hashlib,sys
from pathlib import Path
file=Path(sys.argv[1])
if not file.is_file() or file.is_symlink():
    raise SystemExit("Expected a regular local file")
with file.open('rb') as handle:
    actual=hashlib.file_digest(handle,"sha256").hexdigest()
if actual != sys.argv[2]:
    raise SystemExit("Model verification failed: "+file.name)
PY
}
while read -r expected file; do
    dest=".venv-voice-mlx/weights/$file"
    if [[ -e "$dest" ]]; then
        iris_check_weight "$dest" "$expected"
    else
        if (( offline )); then echo "Missing local model file: $file" >&2; exit 1; fi
        case "$file" in
            config.json) url="$mlx/$file"; max=268;;
            weights.safetensors) url="$mlx/$file"; max=1613977612;;
            silero_vad_16k_sequence.onnx) url="$vad/$file"; max=1246164;;
            *) exit 1;;
        esac
        pending="$(mktemp .venv-voice-mlx/weights/.download.XXXXXXXX)"
        curl -q -fsSL --proto '=https' --proto-redir '=https' --max-time 1200 \
            --max-filesize "$max" --speed-time 65 --speed-limit 4096 "$url" -o "$pending"
        iris_check_weight "$pending" "$expected"
        mv -n "$pending" "$dest"
    fi
    echo "Verified $file"
done < server/voice/metal/SHA256SUMS
# Prime the package imports after installation (also after moving this folder).
export HF_HUB_OFFLINE=1 HF_DATASETS_OFFLINE=1 TRANSFORMERS_OFFLINE=1 HF_HUB_DISABLE_TELEMETRY=1
.venv-voice-mlx/bin/python -I -u - <<'PY'
import mlx.core as mx, mlx_whisper, onnxruntime as ort
assert mx.metal.is_available() and mx.default_device() == mx.gpu
assert 'CPUExecutionProvider' in ort.get_available_providers()
print("Offline", "MLX", mx.__version__, "Whisper", mlx_whisper.__version__, "ORT", ort.__version__)
PY
