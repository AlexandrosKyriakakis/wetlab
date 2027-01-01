"""Small, offline MLX inference worker for BAAI/bge-base-en-v1.5.

Only question similarities travel back to Node. No remote model code, prompt
generation, external service, query logging or writable model cache.
"""

import json
import os
from pathlib import Path
import sys

import mlx.core as mx
from tokenizers import Tokenizer


def model_path():
    if os.getenv("LAB_BGE_PATH"):
        return Path(os.environ["LAB_BGE_PATH"]).expanduser()
    hub = Path(os.getenv("HF_HOME", "~/.cache/huggingface")).expanduser() / "hub"
    base = hub / "models--BAAI--bge-base-en-v1.5"
    return base / "snapshots" / (base / "refs/main").read_text().strip()


class Encoder:
    """BERT encoder with CLS pooling for short question-to-question matching."""

    def __init__(self, path):
        config = json.loads((path / "config.json").read_text())
        self.layers = config["num_hidden_layers"]
        self.heads = config["num_attention_heads"]
        self.dim = config["hidden_size"] // self.heads
        self.eps = config["layer_norm_eps"]
        self.tokenizer = Tokenizer.from_file(str(path / "tokenizer.json"))
        self.tokenizer.enable_truncation(max_length=128)
        self.tokenizer.enable_padding(pad_id=config["pad_token_id"], pad_to_multiple_of=8)
        self.w = mx.load(str(path / "model.safetensors"))

    def norm(self, x, name):
        return mx.fast.layer_norm(x, self.w[name + ".weight"], self.w[name + ".bias"], self.eps)

    def linear(self, x, name):
        return x @ self.w[name + ".weight"].T + self.w[name + ".bias"]

    def embed(self, prompts):
        tokens = self.tokenizer.encode_batch(prompts)
        ids = mx.array([token.ids for token in tokens])
        valid = mx.array([token.attention_mask for token in tokens])
        batch, size = ids.shape
        mask = (valid[:, None, None, :] - 1) * 10000.0
        x = self.norm(
            self.w["embeddings.word_embeddings.weight"][ids]
            + self.w["embeddings.position_embeddings.weight"][:size]
            + self.w["embeddings.token_type_embeddings.weight"][0],
            "embeddings.LayerNorm",
        )
        for layer in range(self.layers):
            name = f"encoder.layer.{layer}."
            q, k, v = [
                self.linear(x, name + "attention.self." + key)
                .reshape(batch, size, self.heads, self.dim)
                .transpose(0, 2, 1, 3)
                for key in ("query", "key", "value")
            ]
            a = mx.fast.scaled_dot_product_attention(q, k, v, scale=self.dim ** -0.5, mask=mask)
            a = a.transpose(0, 2, 1, 3).reshape(batch, size, -1)
            x = self.norm(x + self.linear(a, name + "attention.output.dense"),
                          name + "attention.output.LayerNorm")
            y = self.linear(x, name + "intermediate.dense")
            y = 0.5 * y * (1.0 + mx.erf(y * (0.5 ** 0.5)))
            x = self.norm(x + self.linear(y, name + "output.dense"), name + "output.LayerNorm")

        cls = x[:, 0, :]
        return cls / mx.linalg.norm(cls, axis=-1, keepdims=True)

    def index(self, prompts):
        batches = []
        for i in range(0, len(prompts), 32):
            rows = self.embed(prompts[i:i + 32])
            mx.eval(rows)
            batches.append(rows)
        return mx.concatenate(batches, axis=0)


def serve():
    model = Encoder(model_path())
    previous = None
    matrix = None
    for line in sys.stdin:
        request = json.loads(line)
        prompts = request["prompts"]
        if prompts != previous:
            matrix = model.index(prompts)
            previous = prompts
        reply = {"id": request["id"]}
        if request.get("query"):
            reply["scores"] = (matrix @ model.embed([request["query"]])[0]).tolist()
        print(json.dumps(reply, allow_nan=False, separators=(",", ":")), flush=True)
        del line, request


if __name__ == "__main__":
    serve()
