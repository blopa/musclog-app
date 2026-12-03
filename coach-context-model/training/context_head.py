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
LABELS = [
    "today_food",
    "food_history",
    "lift_history",
    "recent_training",
    "muscle_load",
    "plan",
    "body",
    "goals",
    "review_state",
    "app_help",
    "none",
]
LANGUAGES = ["en", "es", "nl", "pt", "ru", "de", "fr", "it", "pl", "tr"]
STRENGTH = 10.0  # LogisticRegression's C.
THRESHOLD = 0.5


def normalize(text):
    text = unicodedata.normalize("NFKC", text).lower()
    return " ".join("".join(c for c in text if c.isalnum() or c.isspace()).split())


def load_eval():
    """{language: [{"text", "labels"}]}; a missing language is skipped, not an error."""
    found = {}
    for language in LANGUAGES:
        path = EVAL / f"{language}.json"
        if path.exists():
            found[language] = json.loads(path.read_text(encoding="utf-8-sig"))
    return found


def load_training(excluded):
    rows, dropped = [], 0
    for language in LANGUAGES:
        for path in sorted((DATA / language).glob("*.jsonl")) if (DATA / language).is_dir() else []:
            for number, line in enumerate(path.read_text(encoding="utf-8-sig").splitlines(), 1):
                if not line.strip():
                    continue
                try:
                    row = json.loads(line)
                    text, labels, batch = row["text"].strip(), row["labels"], int(row.get("batch", 0))
                except (ValueError, KeyError, TypeError, AttributeError) as error:
                    sys.exit(f"{path}:{number}: not a training row ({error!r})")
                unknown = [label for label in labels if label not in LABELS]
                if unknown or ("none" in labels and len(labels) > 1):
                    sys.exit(f"{path}:{number}: bad labels {labels}")
                if normalize(text) in excluded:
                    dropped += 1
                    continue
                rows.append({"text": text, "labels": set(labels), "language": language, "batch": batch})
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
    """The app's decision (utils/coachContext/labels.ts decideLabels) with the default thresholds."""
    data = [(LABELS[i], s) for i, s in enumerate(row_scores) if LABELS[i] != "none" and s >= THRESHOLD]
    if data:
        return {name for name, _ in sorted(data, key=lambda pair: -pair[1])[:3]}
    return {"none"} if row_scores[LABELS.index("none")] >= THRESHOLD else set()


def evaluate(weights, bias, vectors, gold_rows, languages):
    predicted = scores(weights, bias, vectors) >= THRESHOLD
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
            f"Server {build}; {len(train)} training and {len(test)} test sentences; threshold {THRESHOLD}.",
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
