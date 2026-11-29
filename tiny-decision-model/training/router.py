"""Trains the voice command router and reports how well it routes. Run it through train.sh.

The router is one linear layer over multilingual-e5-small sentence embeddings. The embeddings come
from the llama.cpp build inside llama.rn, so the exported weights fit what a phone computes.
"""

import argparse
import collections
import hashlib
import json
import os
import sys
import unicodedata
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression

HERE = Path(__file__).resolve().parent  # tiny-decision-model/training
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

from llama_server import (  # noqa: E402
    BATCH,
    BATCHING,
    CHUNK,
    PREFIX,
    check_model,
    check_tokenizer,
    embed,
    embed_cached,
    embedding_cache,
    llama_server,
    server_build,
    unit,
)
from report import (  # noqa: E402
    APP_TOOL,
    DOCUMENTED,
    LIQUID,
    THRESHOLDS,
    against_liquid,
    all_tools,
    by_language,
    decide,
    format_report,
    last_batch,
    outcome,
    tally,
    totals,
    unseen_batch,
)

DATA = HERE.parent  # the training sentences, one folder per tool
APP = DATA.parent
EVAL = HERE / "eval"
# What the app ships: the weights, and which model file it has to download for them.
HEAD = APP / "data" / "voiceRouterHead.json"
MODEL_RECORD = APP / "data" / "voiceRouterModel.json"
# Embedded here and again on the phone: a phone that gets other numbers must not use the weights.
REFERENCE = "Start my leg workout"
STRENGTH = 10.0  # LogisticRegression's C.
# Questions the older cases mark "nothing", written before ask_coach existed.
ALSO_COACH = {
    "How much do I weigh?",
    "Did I write a note yesterday?",
    "What is on my weekly review?",
    "Is my progress good?",
}


def normalize(text):
    text = unicodedata.normalize("NFKC", text).lower()
    return " ".join("".join(c for c in text if c.isalnum() or c.isspace()).split())


def load_test():
    foreign = set(json.loads((EVAL / "languages.json").read_text())["not_english"])
    cases = []
    for name in ("cases.json", "heldout.json", "copyx.json"):
        for case in json.loads((EVAL / name).read_text()):
            gold = set(case["accept"]) or {"none"}
            if not case["accept"] and case["text"] in ALSO_COACH:
                gold = {"none", "ask_coach"}
            cases.append({"text": case["text"], "gold": gold, "english": case["text"] not in foreign})
    return cases


def load_native():
    """Test sentences written in each other language of the app ({language: {tool: [sentence]}}), scored per
    language. A tool key with `|` names every right answer."""
    return [
        {"text": text, "gold": set(tool.split("|")), "language": language}
        for language, tools in json.loads((EVAL / "native.json").read_text()).items()
        for tool, texts in tools.items()
        for text in texts
    ]


def held_out(cases):
    """Every test sentence, normalized: training never sees one."""
    return {normalize(c["text"]) for c in [*cases, *load_native()]}


def load_training(data_dir, excluded):
    """Every JSONL row under <tool>/<language>/, one per distinct sentence."""
    found, clashes, counts = {}, {}, collections.Counter()
    for folder in sorted(p for p in data_dir.iterdir() if p.is_dir() and p.resolve() != HERE):
        label = "none" if folder.name == "cant_determine" else folder.name
        allowed = {"none", "cant_determine_tool"} if label == "none" else {label}
        for path in sorted(folder.glob("*/*.jsonl")):
            for number, line in enumerate(path.read_text(encoding="utf-8-sig").splitlines(), 1):
                if not line.strip():
                    continue
                try:
                    row = json.loads(line)
                    text, batch = row["text"].strip(), int(row.get("batch", 0))
                except (ValueError, KeyError, TypeError, AttributeError) as error:
                    sys.exit(f"{path}:{number}: not a training row ({error!r})")
                if row.get("tool", label) not in allowed:
                    sys.exit(f"{path}:{number}: tool {row['tool']!r} in the {folder.name} folder")
                counts["rows read"] += 1
                key = normalize(text)
                if not key:
                    counts["rows with no words"] += 1
                elif key in excluded:
                    counts["rows left out because they are test sentences"] += 1
                elif key not in found:
                    found[key] = {"text": text, "label": label, "batch": batch, "language": path.parent.name}
                elif found[key]["label"] != label:
                    clashes[key] = sorted({label, found[key]["label"], *clashes.get(key, [])})
                else:
                    counts["repeated rows"] += 1
    for key in clashes:
        del found[key]
    if not found:
        sys.exit(f"No training sentences under {data_dir}")
    return list(found.values()), clashes, counts


def default_threads():
    return int(os.environ.get("ROUTER_THREADS", 0)) or min(8, max(1, (os.cpu_count() or 2) // 2))


def fit(x, labels):
    return LogisticRegression(C=STRENGTH, max_iter=3000).fit(x, labels)


def smoke_sample(rows):
    """About 60 sentences a tool, spread over its files."""
    grouped = collections.defaultdict(list)
    for row in rows:
        grouped[row["label"]].append(row)
    return [r for group in grouped.values() for r in group[:: max(1, len(group) // 60)][:60]]


def export(head, probe, path, details):
    """Writes the weights, after checking the rounded numbers still give the trained probabilities."""
    weights, bias = np.round(head.coef_, 6), np.round(head.intercept_, 6)
    logits = probe @ weights.T + bias
    softmax = np.exp(logits - logits.max(1, keepdims=True))
    softmax /= softmax.sum(1, keepdims=True)
    drift = np.abs(softmax - head.predict_proba(probe)).max()
    if drift > 1e-3:
        sys.exit(f"The exported weights disagree with the trained model by {drift:.4f}")
    document = {
        "format": "musclog-voice-router",
        "version": 1,
        "how": "probabilities = softmax(weights x embedding + bias); embedding = L2-normalized mean-pooled output for prefix + sentence",
        **details,
        "classes": head.classes_.tolist(),
        "weights": weights.tolist(),
        "bias": bias.tolist(),
    }
    path.write_text(json.dumps(document, separators=(",", ":")) + "\n")


def record_model(path, name, size, digest):
    """Writes which file the app downloads. Where it is published is kept only while the file is the same."""
    previous = json.loads(path.read_text()) if path.is_file() else {}
    kept = previous if previous.get("sha256") == digest else {}
    document = {
        "repository": kept.get("repository", ""),
        "revision": kept.get("revision", ""),
        "file": name,
        "bytes": size,
        "sha256": digest,
    }
    path.write_text(json.dumps(document, indent=2) + "\n")
    return bool(document["revision"])


def main():
    parser = argparse.ArgumentParser()
    for name in ("server", "gguf", "model", "work"):
        parser.add_argument(f"--{name}", type=Path, required=True)
    parser.add_argument("--revision", required=True)
    parser.add_argument("--vocabulary", type=Path, help="trim.py's vocabulary.tsv, when the encoder is trimmed")
    parser.add_argument("--smoke", action="store_true", help="train on a small sample, to test the pipeline")
    options = parser.parse_args()

    data_dir = Path(os.environ.get("ROUTER_DATA", DATA))
    threads = default_threads()
    results = options.work / "smoke" if options.smoke else HERE / "results"
    results.mkdir(parents=True, exist_ok=True)

    kept = None
    if options.vocabulary:
        from trim import read_vocabulary

        kept, _ = read_vocabulary(options.vocabulary)

    cases = load_test()
    native = load_native()
    rows, clashes, counts = load_training(data_dir, held_out(cases))
    if options.smoke:
        rows = smoke_sample(rows)
    labels = np.array([r["label"] for r in rows])
    print(f"{len(rows)} training sentences, {len(cases) + len(native)} test sentences", flush=True)

    digest = hashlib.sha256(options.gguf.read_bytes()).hexdigest()
    build = server_build(options.server)
    if "10256" not in build:
        print(f"Warning: expected llama.cpp b10256, got: {build}", file=sys.stderr)

    with llama_server(options.server, options.gguf, threads, options.work / "server.log") as post:
        sample = [c["text"] for c in cases]
        for language in sorted({r["language"] for r in rows}):
            group = [r["text"] for r in rows if r["language"] == language]
            sample += group[:: max(1, len(group) // 500)][:500]
        print("Checking the converted model", flush=True)
        checks = [
            check_tokenizer(post, options.model, sample, kept),
            check_model(post, options.model, [c["text"] for c in cases]),
        ]
        for check in checks:
            print(f"  {check}")
        x = embed_cached(post, [r["text"] for r in rows], embedding_cache(options.work, digest, build))
        x_test = embed(post, [c["text"] for c in cases])
        x_native = np.concatenate(
            [embed(post, [c["text"] for c in native[i : i + BATCH]]) for i in range(0, len(native), BATCH)]
        )
        reference = embed(post, [REFERENCE])[0]

    print("Training", flush=True)
    head = fit(x, labels)
    classes = head.classes_.tolist()
    probabilities = head.predict_proba(x_test)
    # A smoke run never replaces what the app ships.
    head_path = results / "router-head.json" if options.smoke else HEAD
    export(
        head,
        x_test,
        head_path,
        {
            "smoke": options.smoke,
            "encoder": {
                "repository": "intfloat/multilingual-e5-small",
                "revision": options.revision,
                "gguf": options.gguf.name,
                "ggufSha256": digest,
                "ggufBytes": options.gguf.stat().st_size,
                "llamaCpp": build.strip(),
                "prefix": PREFIX,
                "pooling": "mean",
            },
            "trainedOn": dict(sorted(collections.Counter(labels.tolist()).items())),
            "reference": {"text": REFERENCE, "embedding": np.round(reference.astype(float), 6).tolist()},
        },
    )
    published = options.smoke or record_model(MODEL_RECORD, options.gguf.name, options.gguf.stat().st_size, digest)

    text = format_report(
        rows=rows,
        counts=counts,
        clashes=clashes,
        kept=kept,
        checks=checks,
        cases=cases,
        native=native,
        probabilities=probabilities,
        native_probabilities=head.predict_proba(x_native),
        classes=classes,
        x=x,
        labels=labels,
        fit_fn=fit,
        gguf_name=options.gguf.name,
        gguf_bytes=options.gguf.stat().st_size,
        build=build,
        smoke=options.smoke,
    )
    (results / "REPORT.md").write_text(text)
    print()
    print(text)
    print(f"Report:  {results / 'REPORT.md'}")
    print(f"Weights: {head_path}")
    if not published:
        print("The app offers the download only once the model file is published: ./publish.sh <user>/<repository>")


if __name__ == "__main__":
    main()
