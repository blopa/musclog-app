"""Trains the coach context head and reports how well it routes. Run it through train.sh.

The head is one sigmoid per label over multilingual-e5-small embeddings, so a sentence can need several
kinds of app data at once. The embeddings come from the llama.cpp build inside llama.rn and from the
exact encoder file the app downloads, so the exported weights fit what a phone computes.
"""

import argparse
import collections
import json
import sys
import unicodedata
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
APP = ROOT.parent
sys.path.insert(0, str(APP / "tiny-decision-model" / "training"))

from llama_server import (  # noqa: E402
    BATCHING,
    embed,
    embed_cached,
    embedding_cache,
    llama_server,
    server_build,
)

DATA = ROOT / "data"
EVAL = ROOT / "eval"
HEAD = APP / "data" / "coachContextHead.json"
SPEC = ROOT / "sentenceSpec.json"
RULES = APP / "data" / "rules" / "coach.json"
SPEC_DATA = json.loads(SPEC.read_text(encoding="utf-8-sig"))
LABELS = SPEC_DATA["labels"]
LANGUAGES = list(SPEC_DATA["languages"])
ROUTING = json.loads(RULES.read_text(encoding="utf-8-sig"))["routing"]
STRENGTH = 10.0  # LogisticRegression's C.
THRESHOLD = ROUTING["labelThreshold"]
THRESHOLD_OVERRIDES = ROUTING["labelThresholdOverrides"]
MAX_LABELS = ROUTING["maxLabels"]


def threshold_for(label):
    return THRESHOLD_OVERRIDES.get(label, THRESHOLD)


THRESHOLDS = np.array([threshold_for(label) for label in LABELS])


def normalize(text):
    text = unicodedata.normalize("NFKC", text).lower()
    return " ".join("".join(c for c in text if c.isalnum() or c.isspace()).split())


def load_eval():
    """{language: [{"text", "labels"}]} from eval/<language>.json and eval/<language>/*.jsonl; a missing language is skipped."""
    found = {}
    for language in LANGUAGES:
        cases = []
        path = EVAL / f"{language}.json"
        if path.exists():
            cases.extend(json.loads(path.read_text(encoding="utf-8-sig")))
        folder = EVAL / language
        if folder.is_dir():
            for file in sorted(folder.glob("*.jsonl")):
                for number, line in enumerate(file.read_text(encoding="utf-8-sig").splitlines(), 1):
                    if line.strip():
                        try:
                            cases.append(json.loads(line))
                        except ValueError as error:
                            sys.exit(f"{file}:{number}: not a test row ({error!r})")
        if cases:
            found[language] = cases
    return found


def load_training(excluded):
    rows, dropped = [], 0
    for language in LANGUAGES:
        folder = DATA / language
        paths = sorted(folder.glob("*.jsonl")) + sorted(folder.glob("*/*.jsonl")) if folder.is_dir() else []
        for path in paths:
            for number, line in enumerate(path.read_text(encoding="utf-8-sig").splitlines(), 1):
                if not line.strip():
                    continue
                try:
                    row = json.loads(line)
                    text, labels = row["text"].strip(), row["labels"]
                except (ValueError, KeyError, TypeError, AttributeError) as error:
                    sys.exit(f"{path}:{number}: not a training row ({error!r})")
                unknown = [label for label in labels if label not in LABELS]
                if unknown or ("none" in labels and len(labels) > 1):
                    sys.exit(f"{path}:{number}: bad labels {labels}")
                if normalize(text) in excluded:
                    dropped += 1
                    continue
                rows.append({"text": text, "labels": set(labels), "language": language, "source": path.relative_to(DATA / language).as_posix()})
    if dropped:
        print(f"Left out {dropped} training sentences that are also test sentences")
    return rows


def targets(rows):
    return np.array([[label in row["labels"] for label in LABELS] for row in rows], dtype=bool)


def fit(vectors, y):
    weights, bias = [], []
    for column in range(len(LABELS)):
        if y[:, column].sum() == 0:
            weights.append(np.zeros(vectors.shape[1]))
            bias.append(-10.0)
            continue
        model = LogisticRegression(C=STRENGTH, max_iter=2000, class_weight="balanced")
        model.fit(vectors, y[:, column])
        weights.append(model.coef_[0])
        bias.append(float(model.intercept_[0]))
    return np.array(weights), np.array(bias)


def scores(weights, bias, vectors):
    return 1.0 / (1.0 + np.exp(-(vectors @ weights.T + bias)))


def decide(row_scores):
    """The app's decision (utils/coachContext/labels.ts decideLabels) with data/rules/coach.json's thresholds and label cap."""
    data = [(LABELS[i], s) for i, s in enumerate(row_scores) if LABELS[i] != "none" and s >= THRESHOLDS[i]]
    if data:
        return {name for name, _ in sorted(data, key=lambda pair: -pair[1])[:MAX_LABELS]}
    none = LABELS.index("none")
    return {"none"} if row_scores[none] >= THRESHOLDS[none] else set()


def evaluate(weights, bias, vectors, gold_rows, languages):
    predicted = scores(weights, bias, vectors) >= THRESHOLDS
    gold = targets(gold_rows)
    lines = ["| Language | " + " | ".join(f"{label}" for label in LABELS) + " | exact | uncertain |", "|---|" + "---|" * (len(LABELS) + 2)]
    totals = collections.Counter()
    for language in languages:
        members = [i for i, row in enumerate(gold_rows) if row["language"] == language]
        if not members:
            continue
        cells = []
        for column, label in enumerate(LABELS):
            tp = int((predicted[members, column] & gold[members, column]).sum())
            fp = int((predicted[members, column] & ~gold[members, column]).sum())
            fn = int((~predicted[members, column] & gold[members, column]).sum())
            totals[label, "tp"] += tp
            totals[label, "fp"] += fp
            totals[label, "fn"] += fn
            precision = tp / (tp + fp) if tp + fp else None
            recall = tp / (tp + fn) if tp + fn else None
            cells.append(
                "-" if precision is None and recall is None else f"{'-' if precision is None else f'{precision:.2f}'}/{'-' if recall is None else f'{recall:.2f}'}"
            )
        row_scores = scores(weights, bias, vectors[members])
        decided = [decide(s) for s in row_scores]
        exact = np.mean([d == gold_rows[i]["labels"] for d, i in zip(decided, members)])
        uncertain = np.mean([not d for d in decided])
        lines.append(f"| {language} | " + " | ".join(cells) + f" | {exact:.2f} | {uncertain:.2f} |")
    summary = []
    for label in LABELS:
        tp, fp, fn = totals[label, "tp"], totals[label, "fp"], totals[label, "fn"]
        precision = tp / (tp + fp) if tp + fp else float("nan")
        recall = tp / (tp + fn) if tp + fn else float("nan")
        summary.append(f"| {label} | {precision:.3f} | {recall:.3f} | {tp + fn} |")
    return lines, summary


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--server", required=True)
    parser.add_argument("--gguf", required=True)
    parser.add_argument("--encoder-sha256", required=True)
    parser.add_argument("--work", required=True)
    parser.add_argument("--smoke", action="store_true")
    args = parser.parse_args()
    work = Path(args.work)

    evals = load_eval()
    if not evals:
        sys.exit("No test sentences in coach-context-model/eval/.")
    excluded = {normalize(case["text"]) for cases in evals.values() for case in cases}
    train = load_training(excluded)
    if not train:
        sys.exit("No training sentences in coach-context-model/data/.")
    test = [
        {"text": c["text"], "labels": set(c["labels"]), "language": language}
        for language, cases in evals.items()
        for c in cases
    ]
    if args.smoke:
        rng = np.random.default_rng(0)
        train = [train[i] for i in rng.permutation(len(train))[: min(len(train), 400)]]
        test = [test[i] for i in rng.permutation(len(test))[: min(len(test), 200)]]

    build = server_build(Path(args.server))
    cache = embedding_cache(work, args.encoder_sha256, build)
    threads = max(1, min(8, (__import__("os").cpu_count() or 2) // 2))
    print(f"Server: {build}\nTraining sentences: {len(train)}, test sentences: {len(test)}")
    with llama_server(Path(args.server), Path(args.gguf), threads, work / "server.log", BATCHING) as post:
        print(check_reference(post))
        x_train = embed_cached(post, [r["text"] for r in train], cache)
        x_test = embed_cached(post, [r["text"] for r in test], cache)

    weights, bias = fit(x_train, targets(train))
    train_counts = collections.Counter(label for r in train for label in (r["labels"] or {"(follow-up)"}))
    per_language, per_label = evaluate(weights, bias, x_test, test, LANGUAGES)
    report = "\n".join(
        [
            "# Coach context head",
            "",
            f"Server {build}; {len(train)} training and {len(test)} test sentences; threshold {THRESHOLD}"
            f" (overrides {THRESHOLD_OVERRIDES or 'none'}), at most {MAX_LABELS} labels.",
            "",
            "Training sentences per label: " + ", ".join(f"{k} {v}" for k, v in sorted(train_counts.items())),
            "",
            "## Test sentences, precision/recall per label by language (exact = the app's decision equals the gold labels; uncertain = no label above threshold)",
            "",
            *per_language,
            "",
            "## All languages",
            "",
            "| Label | Precision | Recall | Test sentences |",
            "|---|---|---|---|",
            *per_label,
            "",
        ]
    )

    out_dir = work / "smoke" if args.smoke else ROOT / "training" / "results"
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "REPORT.md").write_text(report, encoding="utf-8")
    head = {
        "format": "musclog-coach-context",
        "version": 1,
        "smoke": args.smoke,
        "encoderSha256": args.encoder_sha256,
        "trainedOn": {"sentences": len(train), "perLabel": dict(sorted(train_counts.items()))},
        "labels": LABELS,
        "dimension": int(weights.shape[1]),
        "threshold": THRESHOLD,
        "weights": [[round(float(v), 6) for v in row] for row in weights],
        "bias": [round(float(v), 6) for v in bias],
    }
    head_path = out_dir / "coachContextHead.json" if args.smoke else HEAD
    head_path.write_text(json.dumps(head, separators=(",", ":")) + "\n", encoding="utf-8")
    print(report)
    print(f"Wrote {head_path} and {out_dir / 'REPORT.md'}")


def check_reference(post):
    """The voice router's own reference sentence must embed as the phone computed it when that head was trained."""
    reference = json.loads((APP / "data" / "voiceRouterHead.json").read_text())["reference"]
    here = embed(post, [reference["text"]])[0]
    trained = np.array(reference["embedding"], dtype=np.float32)
    cosine = float(here @ (trained / np.linalg.norm(trained)))
    if cosine < 0.99:
        sys.exit(f"This server embeds the reference sentence differently from the shipped router (cosine {cosine:.4f}).")
    return f"The encoder reproduces the shipped router's reference embedding (cosine {cosine:.4f})"


if __name__ == "__main__":
    main()
