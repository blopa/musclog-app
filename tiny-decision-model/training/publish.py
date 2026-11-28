"""Uploads the converted encoder to a public Hugging Face repository and pins it for the app.

Run it through publish.sh, after train.sh. It creates the repository if it is missing, uploads the
model file and its model card in one commit, and writes that commit to data/voiceRouterModel.json,
which is what makes the app offer the download.
"""

import argparse
import hashlib
import json
import os
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP = HERE.parents[1]
HEAD = APP / "data" / "voiceRouterHead.json"
MODEL_RECORD = APP / "data" / "voiceRouterModel.json"
LINKS = APP / "constants" / "projectLinks.json"


def trimming(file):
    """What the card says about a vocabulary trimmed by trim.py (train.sh --trim), or nothing."""
    if not file.endswith("-trimmed.gguf"):
        return ""
    sys.path.insert(0, str(HERE))
    from trim import read_vocabulary

    kept, _ = read_vocabulary(HERE / "vocabulary.tsv")
    return f"""
The vocabulary is cut to the ten languages Musclog speaks (English, Spanish, Portuguese, Dutch,
Russian, German, French, Italian, Polish and Turkish): {len(kept):,} of the 250,002 word pieces are kept,
the rows of the others are removed, and token ids are renumbered. Every kept row and the rest of the
model are byte for byte the full conversion's, so a text whose pieces were all kept gets the same
embedding; a word that needed a removed piece is split into smaller ones. Text in other languages and
scripts is not supported. How the pieces were chosen: `tiny-decision-model/training/trim.py`.
"""


def card(file, digest, app_url):
    trimmed = trimming(file)
    return f"""---
license: mit
base_model: intfloat/multilingual-e5-small
base_model_relation: quantized
pipeline_tag: sentence-similarity
tags:
  - gguf
  - llama.cpp
---

# multilingual-e5-small, GGUF, for the Musclog voice router

[`intfloat/multilingual-e5-small`](https://huggingface.co/intfloat/multilingual-e5-small) (MIT
license, Liang Wang et al.) converted to GGUF with llama.cpp b10256 for [Musclog]({app_url}). The
weights are the authors'; only the file format and quantization differ{" and the vocabulary is cut" if trimmed else ""}.

llama.cpp's b10256 converter gives this model a WordPiece tokenizer. This file has the model's own
SentencePiece tokenizer instead. The training code, its data and the one-line fix are in
[`tiny-decision-model/`]({app_url}/tree/main/tiny-decision-model).
{trimmed}
Embed `query: ` followed by the text, with mean pooling, and L2-normalize the result.

| File | SHA-256 |
|---|---|
| `{file}` | `{digest}` |
"""


def sha256(path):
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def main():
    parser = argparse.ArgumentParser(prog="publish.sh", description=__doc__.split("\n")[0])
    parser.add_argument("repository", help="<user or organization>/<name>")
    parser.add_argument("--dry-run", action="store_true", help="check the local file and send nothing")
    options = parser.parse_args()
    if not re.fullmatch(r"[A-Za-z0-9][\w.-]*/[A-Za-z0-9][\w.-]*", options.repository):
        sys.exit(f"Not a repository name: {options.repository!r}. Use <user>/<name>.")

    record = json.loads(MODEL_RECORD.read_text())
    trained_on = json.loads(HEAD.read_text())["encoder"]["ggufSha256"]
    if record["sha256"] != trained_on:
        sys.exit("data/voiceRouterModel.json and data/voiceRouterHead.json disagree. Run ./train.sh again.")
    cache = os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache"
    work = Path(os.environ.get("ROUTER_WORK") or Path(cache) / "musclog-voice-router")
    model = work / "gguf" / record["file"]
    if not model.is_file():
        sys.exit(f"No model file at {model}. Run ./train.sh first.")
    if sha256(model) != trained_on:
        sys.exit(f"{model} is not the file the weights were trained on. Run ./train.sh again.")

    text = card(record["file"], record["sha256"], json.loads(LINKS.read_text())["githubRepoUrl"])
    if options.dry_run:
        print(f"Would upload {model} ({record['bytes'] / 1e6:.0f} MB) to {options.repository}, with this card:\n")
        print(text)
        return

    from huggingface_hub import CommitOperationAdd, HfApi
    from huggingface_hub.errors import LocalTokenNotFoundError

    api = HfApi()
    try:
        api.whoami()
    except LocalTokenNotFoundError:
        sys.exit("No Hugging Face token. Set HF_TOKEN, or run: uvx --from huggingface_hub hf auth login")
    api.create_repo(options.repository, repo_type="model", private=False, exist_ok=True)
    if api.model_info(options.repository).private:
        sys.exit(f"{options.repository} is private, so phones could not download from it. Make it public first.")
    commit = api.create_commit(
        options.repository,
        operations=[
            CommitOperationAdd(path_in_repo=record["file"], path_or_fileobj=str(model)),
            CommitOperationAdd(path_in_repo="README.md", path_or_fileobj=text.encode()),
        ],
        commit_message="Add the Musclog voice router encoder",
    )
    uploaded = api.get_paths_info(options.repository, [record["file"]], revision=commit.oid)
    if not uploaded or uploaded[0].lfs is None or uploaded[0].lfs.sha256 != record["sha256"]:
        sys.exit("The uploaded file does not have the expected checksum. Nothing was recorded.")

    record.update(repository=options.repository, revision=commit.oid)
    MODEL_RECORD.write_text(json.dumps(record, indent=2) + "\n")
    print(f"Published {options.repository} at {commit.oid}.")
    print("Commit data/voiceRouterModel.json: builds that include it offer the download.")


if __name__ == "__main__":
    main()
