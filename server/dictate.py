"""One local, user-triggered spoken question at a time. Input is mono 16 kHz PCM."""
from pathlib import Path
import base64, json, os, sys
from faster_whisper import WhisperModel
import numpy as np

repo = Path.home()/'.cache/huggingface/hub/models--mobiuslabsgmbh--faster-whisper-large-v3-turbo/snapshots'
folder = next(p for p in repo.glob('*') if (p/'model.bin').is_file())
model = WhisperModel(str(folder), device='cpu', compute_type='int8', cpu_threads=6, local_files_only=True)
for line in sys.stdin:
    try:
        raw = base64.b64decode(line.strip(),validate=True)
        y = np.frombuffer(raw, dtype='<i2').astype('float32') / 32768
        words = ''
        if 1600 < len(y) <= 16*16000 and np.sqrt(np.mean(y*y)) > 0.0007:
            segments, info = model.transcribe(y, language='en', beam_size=1, condition_on_previous_text=False, vad_filter=True, vad_parameters={'min_silence_duration_ms':450,'speech_pad_ms':250})
            words = ' '.join(s.text.strip() for s in segments if s.no_speech_prob < .75)
        print(json.dumps({'text':words[:420]}),flush=True)
    except Exception:
        print('{"text":""}',flush=True)
