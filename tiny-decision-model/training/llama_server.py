"""Manages llama-server subprocesses, embedding computation/caching, and model/tokenizer parity checks."""

import contextlib
import hashlib
import json
import os
import socket
import subprocess
import sys
import time
import urllib.request

import numpy as np
from tokenizers import Tokenizer

PREFIX = "query: "  # e5 models are trained with it; the app has to send the same.
BATCH = 128
CHUNK = 2048  # sentences per cache file: what an interrupted run can lose.
# How llama-server batches: wide, to embed thousands of sentences.
BATCHING = ("-c", "4096", "-b", "4096", "-ub", "4096", "-np", "8")


def server_build(binary):
    version = subprocess.run(
        [str(binary), "--version"],
        capture_output=True,
        text=True,
        env={**os.environ, "LD_LIBRARY_PATH": str(binary.parent)},
    )
    return next((line for line in (version.stdout + version.stderr).splitlines() if "version" in line), "unknown")


def embedding_cache(work, digest, build):
    # The model file and the build name the cache: other ones would give other numbers.
    return work / "cache" / hashlib.sha256(f"{digest} {build}".encode()).hexdigest()[:16]


@contextlib.contextmanager
def llama_server(binary, gguf, threads, log_path, flags=BATCHING, poll=0.5):
    """A llama-server on `gguf`. Yields a function that posts to it, whose `pid` is the server's."""
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    # An inherited LLAMA_API_KEY or LLAMA_ARG_* would change how the server answers.
    environment = {k: v for k, v in os.environ.items() if not k.startswith("LLAMA_")}
    environment["LD_LIBRARY_PATH"] = str(binary.parent)
    command = [str(binary), "-m", str(gguf), "--embedding", "--pooling", "mean", "-t", str(threads)]
    command += [*flags, "--host", "127.0.0.1", "--port", str(port)]
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))

    def post(path, body):
        request = urllib.request.Request(
            f"http://127.0.0.1:{port}{path}", json.dumps(body).encode(), {"Content-Type": "application/json"}
        )
        with opener.open(request, timeout=600) as response:
            return json.load(response)

    with open(log_path, "w") as log:
        process = subprocess.Popen(command, stdout=log, stderr=subprocess.STDOUT, env=environment)
        try:
            deadline = time.monotonic() + 120
            while True:
                if process.poll() is not None:
                    sys.exit(f"llama-server stopped; see {log_path}")
                try:
                    opener.open(f"http://127.0.0.1:{port}/health", timeout=2).close()
                    break
                except OSError:
                    if time.monotonic() > deadline:
                        sys.exit(f"llama-server did not become ready; see {log_path}")
                    time.sleep(poll)
            post.pid = process.pid
            yield post
        finally:
            process.terminate()
            try:
                process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                process.kill()


def unit(vectors):
    return vectors / np.linalg.norm(vectors, axis=1, keepdims=True)


def embed(post, texts):
    data = post("/v1/embeddings", {"input": [PREFIX + t for t in texts]})["data"]
    return unit(np.array([d["embedding"] for d in sorted(data, key=lambda d: d["index"])], dtype=np.float32))


def embed_cached(post, texts, cache):
    """Embeddings for `texts`, computing only those no earlier run saved."""
    cache.mkdir(parents=True, exist_ok=True)
    known = {}
    for path in cache.glob("*.npz"):
        with np.load(path) as saved:
            known.update(zip(saved["keys"].tolist(), saved["vectors"]))
    keys = [hashlib.sha256((PREFIX + t).encode()).hexdigest() for t in texts]
    missing = list({k: t for k, t in zip(keys, texts) if k not in known}.items())
    print(f"Embeddings: {len(texts) - len(missing)} saved, {len(missing)} to compute", flush=True)
    started = time.time()
    for start in range(0, len(missing), CHUNK):
        part = missing[start : start + CHUNK]
        vectors = np.concatenate(
            [embed(post, [t for _, t in part[i : i + BATCH]]) for i in range(0, len(part), BATCH)]
        )
        names = [k for k, _ in part]
        path = cache / f"{hashlib.sha256(''.join(names).encode()).hexdigest()[:16]}.npz"
        with open(path.with_suffix(".tmp"), "wb") as handle:
            np.savez(handle, keys=np.array(names), vectors=vectors)
        path.with_suffix(".tmp").replace(path)
        known.update(zip(names, vectors))
        done = start + len(part)
        left = (len(missing) - done) * (time.time() - started) / done
        print(f"  {done}/{len(missing)}, about {left:.0f} s left", flush=True)
    return np.stack([known[k] for k in keys])


def check_tokenizer(post, model_dir, texts, kept=None):
    """With a trimmed vocabulary (`kept`, the original id of each new id), a sentence whose original
    pieces were all kept must still split exactly as before; the others are counted, not failed."""
    reference = Tokenizer.from_file(str(model_dir / "tokenizer.json"))
    kept_set = set(kept or ())
    wrong, resplit = [], []
    for text in texts:
        tokens = post("/tokenize", {"content": PREFIX + text, "add_special": True})["tokens"]
        if kept:
            tokens = [kept[t] for t in tokens]
        original = reference.encode(PREFIX + text).ids
        if kept and not kept_set.issuperset(original):
            resplit.append(text)
        elif tokens != original:
            wrong.append(text)
    checked = len(texts) - len(resplit)
    if len(wrong) > checked / 100:
        sys.exit(
            f"The converted tokenizer differs on {len(wrong)} of {checked} sentences, such as "
            f"{wrong[:3]}. Do not train on this file."
        )
    summary = f"{checked - len(wrong)} of {len(texts)} sentences tokenize exactly as the original model" + (
        f" (different: {wrong[:5]})" if wrong else ""
    )
    if kept:
        summary += f"; {len(resplit)} use a word piece the trimmed vocabulary dropped" + (
            f", such as {resplit[:5]}" if resplit else ""
        )
    return summary


def check_model(post, model_dir, texts):
    """Compares llama.cpp's embeddings with the original model's."""
    import torch
    from transformers import AutoModel, AutoTokenizer

    tokenizer = AutoTokenizer.from_pretrained(model_dir)
    model = AutoModel.from_pretrained(model_dir).eval()
    original, converted = [], []
    with torch.no_grad():
        for start in range(0, len(texts), 32):
            part = texts[start : start + 32]
            inputs = tokenizer([PREFIX + t for t in part], padding=True, return_tensors="pt")
            hidden = model(**inputs).last_hidden_state
            mask = inputs["attention_mask"].unsqueeze(-1)
            original.append(((hidden * mask).sum(1) / mask.sum(1)).numpy())
            converted.append(embed(post, part))
    cosine = (unit(np.concatenate(original)) * np.concatenate(converted)).sum(1)
    if cosine.mean() < 0.99:
        sys.exit(f"The converted model drifts from the original (mean cosine {cosine.mean():.4f}). Do not use it.")
    return f"cosine to the original model's embeddings: mean {cosine.mean():.4f}, lowest {cosine.min():.4f}"
