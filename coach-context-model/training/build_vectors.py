"""Embeds the exercise names and the app help snippets the coach router looks up.

Run it through the venv that train.sh makes, with the same --server, --gguf, --encoder-sha256 and --work
values train.sh prints:

    "$WORK/venv/bin/python" -I coach-context-model/training/build_vectors.py \
        --server "$SERVER" --gguf "$GGUF" --encoder-sha256 "$ENCODER_SUM" --work "$WORK"

The vectors come from the same encoder file the phone downloads, so they match what the phone computes.
Rows are unit vectors multiplied by 127 and rounded to signed bytes, as utils/coachContext/vectorIndexFile.ts reads them.
"""

import argparse
import base64
import json
import os
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
APP = ROOT.parent
sys.path.insert(0, str(APP / "tiny-decision-model" / "training"))

from llama_server import (  # noqa: E402
    BATCHING,
    embed_cached,
    embedding_cache,
    llama_server,
    server_build,
)

DATA = APP / "data"
VECTOR_FORMAT = "musclog-vectors"
APP_HELP_FORMAT = "musclog-app-help"
QUANTIZATION = 127
ID_PREFIX = "fx-"
LANGUAGE_FILES = {
    "de-DE": "exercisesDeDe.json",
    "es-ES": "exercisesEsEs.json",
    "fr-FR": "exercisesFrFr.json",
    "it-IT": "exercisesItIt.json",
    "nl-NL": "exercisesNlNl.json",
    "pl-PL": "exercisesPlPl.json",
    "pt-BR": "exercisesPtBr.json",
    "ru-RU": "exercisesRuRu.json",
    "tr-TR": "exercisesTrTr.json",
    "zh-CN": "exercisesZhCn.json",
}


def load_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_atomic(path, payload):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + ".tmp")
    temporary.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    os.replace(temporary, path)


def quantize(vectors):
    rows = np.clip(np.rint(vectors * QUANTIZATION), -QUANTIZATION, QUANTIZATION).astype(np.int8)
    return base64.b64encode(rows.tobytes()).decode("ascii")


def vector_file(ids, vectors, encoder_sha256):
    if len(ids) != len(vectors):
        sys.exit(f"{len(ids)} ids for {len(vectors)} vectors")
    return {
        "format": VECTOR_FORMAT,
        "version": 1,
        "encoderSha256": encoder_sha256,
        "dim": int(vectors.shape[1]),
        "ids": list(ids),
        "data": quantize(vectors),
    }


def exercise_rows():
    """(id, English name) for every bundled exercise, joined through the catalogue structure."""
    names = {row["exerciseSlug"]: row["name"] for row in load_json(DATA / "exercisesEnUS.json")}
    rows = []
    for exercise in load_json(DATA / "exercisesData.json"):
        slug = exercise["__freeExerciseDbId"]
        if slug not in names:
            sys.exit(f"exercisesData.json has {slug} but exercisesEnUS.json does not")
        rows.append((ID_PREFIX + slug, names[slug]))
    return rows


def all_language_rows():
    rows = []
    for language, filename in LANGUAGE_FILES.items():
        for row in load_json(DATA / filename):
            rows.append((f"{ID_PREFIX}{row['exerciseSlug']}|{language}", row["name"]))
    return rows


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--server", required=True)
    parser.add_argument("--gguf", required=True)
    parser.add_argument("--encoder-sha256", required=True)
    parser.add_argument("--work", required=True)
    parser.add_argument("--all-languages", action="store_true")
    args = parser.parse_args()
    work = Path(args.work)

    snippets = load_json(ROOT / "data" / "appHelpSnippets.json")["snippets"]
    exercises = exercise_rows()
    build = server_build(Path(args.server))
    cache = embedding_cache(work, args.encoder_sha256, build)
    threads = max(1, min(8, (os.cpu_count() or 2) // 2))
    extra = all_language_rows() if args.all_languages else []

    print(f"Server: {build}\nExercises: {len(exercises)}, app help snippets: {len(snippets)}")
    with llama_server(Path(args.server), Path(args.gguf), threads, work / "server.log", BATCHING) as post:
        exercise_vectors = embed_cached(post, [name for _, name in exercises], cache)
        help_vectors = embed_cached(post, [snippet["text"] for snippet in snippets], cache)
        extra_vectors = embed_cached(post, [name for _, name in extra], cache) if extra else None

    write_atomic(
        DATA / "coachExerciseVectors.json",
        vector_file([identifier for identifier, _ in exercises], exercise_vectors, args.encoder_sha256),
    )
    write_atomic(
        DATA / "coachAppHelp.json",
        {
            "format": APP_HELP_FORMAT,
            "version": 1,
            "snippets": [{"id": s["id"], "text": s["text"]} for s in snippets],
            "index": vector_file([s["id"] for s in snippets], help_vectors, args.encoder_sha256),
        },
    )
    if extra:
        write_atomic(
            work / "out" / "coachExerciseVectorsAll.json",
            vector_file([identifier for identifier, _ in extra], extra_vectors, args.encoder_sha256),
        )
    print(f"Wrote {DATA / 'coachExerciseVectors.json'} and {DATA / 'coachAppHelp.json'}")


if __name__ == "__main__":
    main()
