"""Trains the in-workout voice command head and reports how well it classifies. Run it through train.sh.

The head is one single-choice softmax linear layer over multilingual-e5-small embeddings. The embeddings
come from the llama.cpp build inside llama.rn and from the exact encoder file the app downloads, so the
exported weights fit what a phone computes.
"""

import argparse
import collections
import json
import os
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
HEAD = APP / "data" / "workoutVoiceHead.json"
SPEC = ROOT / "sentenceSpec.json"
RULES = APP / "data" / "rules" / "training.json"
SPEC_DATA = json.loads(SPEC.read_text(encoding="utf-8-sig"))
CLASSES = SPEC_DATA["classes"]
LANGUAGES = list(SPEC_DATA["languages"])
THRESHOLD = float(json.loads(RULES.read_text(encoding="utf-8-sig"))["workoutVoice"]["confidenceThreshold"])
STRENGTH = 10.0  # LogisticRegression's C.


def normalize(text):
    text = unicodedata.normalize("NFKC", text).lower()
    return " ".join("".join(c for c in text if c.isalnum() or c.isspace()).split())


def load_eval():
    """{language: [{"text", "label"}]} from eval/<language>/*.jsonl; a missing language is skipped."""
    found = {}
    for language in LANGUAGES:
        cases = []
        folder = EVAL / language
        if folder.is_dir():
            for file in sorted(folder.glob("*.jsonl")):
                stem = file.stem
                for number, line in enumerate(file.read_text(encoding="utf-8-sig").splitlines(), 1):
                    if not line.strip():
                        continue
                    try:
                        row = json.loads(line)
                        text, label = row["text"].strip(), row["label"]
                    except (ValueError, KeyError, TypeError, AttributeError) as error:
                        sys.exit(f"{file}:{number}: not a test row ({error!r})")
                    if not text:
                        sys.exit(f"{file}:{number}: empty text")
                    if label not in CLASSES:
                        sys.exit(f"{file}:{number}: unknown label {label!r}")
                    if stem in CLASSES and label != stem:
                        sys.exit(f"{file}:{number}: label {label!r} in {file.name}")
                    cases.append({"text": text, "label": label})
        if cases:
            found[language] = cases
    return found


def load_training(excluded):
    """Loads training rows from data/<language>/<class>/*.jsonl, dropping eval overlaps, duplicates, and clashes."""
    found, clashes, dropped, duplicates = {}, {}, 0, 0
    for language in LANGUAGES:
        lang_dir = DATA / language
        if not lang_dir.is_dir():
            continue
        for class_dir in sorted(p for p in lang_dir.iterdir() if p.is_dir()):
            folder_class = class_dir.name
            if folder_class not in CLASSES:
                sys.exit(f"{class_dir}: unknown class folder {folder_class!r}")
            for path in sorted(class_dir.glob("*.jsonl")):
                for number, line in enumerate(path.read_text(encoding="utf-8-sig").splitlines(), 1):
                    if not line.strip():
                        continue
                    try:
                        row = json.loads(line)
                        text, label = row["text"].strip(), row["label"]
                    except (ValueError, KeyError, TypeError, AttributeError) as error:
                        sys.exit(f"{path}:{number}: not a training row ({error!r})")
                    if not text:
                        sys.exit(f"{path}:{number}: empty text")
                    if label not in CLASSES or label != folder_class:
                        sys.exit(f"{path}:{number}: label {label!r} in {folder_class} folder")
                    key = normalize(text)
                    if not key:
                        continue
                    if key in excluded:
                        dropped += 1
                        continue
                    if key not in found:
                        found[key] = {
                            "text": text,
                            "label": label,
                            "language": language,
                            "source": path.relative_to(lang_dir).as_posix(),
                        }
                    elif found[key]["label"] != label:
                        clashes[key] = sorted({label, found[key]["label"], *clashes.get(key, [])})
                    else:
                        duplicates += 1
    for key in clashes:
        del found[key]
    if dropped:
        print(f"Left out {dropped} training sentences that are also test sentences")
    if duplicates:
        print(f"Skipped {duplicates} duplicate training sentences")
    if clashes:
        print(f"Dropped {len(clashes)} training sentences with conflicting labels")
    return list(found.values())


def smoke_sample(rows, max_rows=400, seed=0):
    """Stratified sample across classes so a quick smoke run covers every available class."""
    if len(rows) <= max_rows:
        return rows
    rng = np.random.default_rng(seed)
    by_class = collections.defaultdict(list)
    for row in rows:
        by_class[row["label"]].append(row)
    per_class = max(1, max_rows // max(1, len(by_class)))
    sampled = []
    for cls in CLASSES:
        group = by_class.get(cls, [])
        if not group:
            continue
        indices = rng.permutation(len(group))[:per_class]
        sampled.extend(group[int(i)] for i in indices)
    return sampled[:max_rows]


def fit(vectors, labels):
    """Fits multinomial LogisticRegression and returns (model, weights, bias) aligned to CLASSES order."""
    model = LogisticRegression(C=STRENGTH, max_iter=3000)
    model.fit(vectors, labels)
    class_to_idx = {cls: i for i, cls in enumerate(model.classes_)}
    dim = vectors.shape[1]
    if set(CLASSES) == set(class_to_idx):
        order = [class_to_idx[cls] for cls in CLASSES]
        weights = model.coef_[order]
        bias = model.intercept_[order]
        return model, weights, bias
    weights = np.zeros((len(CLASSES), dim), dtype=np.float64)
    bias = np.full(len(CLASSES), -10.0, dtype=np.float64)
    for out_idx, cls in enumerate(CLASSES):
        if cls in class_to_idx:
            in_idx = class_to_idx[cls]
            weights[out_idx] = model.coef_[in_idx]
            bias[out_idx] = model.intercept_[in_idx]
    return model, weights, bias


def softmax_probabilities(weights, bias, vectors):
    logits = vectors @ weights.T + bias
    shifted = logits - logits.max(axis=1, keepdims=True)
    exp_logits = np.exp(shifted)
    return exp_logits / exp_logits.sum(axis=1, keepdims=True)


def verify_export(model, weights, bias, probe):
    """Checks that rounded exported weights reproduce model.predict_proba within 1e-3."""
    rounded_w = np.round(weights, 6)
    rounded_b = np.round(bias, 6)
    exported = softmax_probabilities(rounded_w, rounded_b, probe)
    trained = model.predict_proba(probe)
    class_to_idx = {cls: i for i, cls in enumerate(model.classes_)}
    if set(CLASSES) == set(class_to_idx):
        order = [class_to_idx[cls] for cls in CLASSES]
        drift = float(np.abs(exported - trained[:, order]).max())
    else:
        present_out = [i for i, c in enumerate(CLASSES) if c in class_to_idx]
        present_in = [class_to_idx[CLASSES[i]] for i in present_out]
        drift = float(np.abs(exported[:, present_out] - trained[:, present_in]).max())
    if drift > 1e-3:
        sys.exit(f"The exported weights disagree with the trained model by {drift:.4f}")
    return rounded_w, rounded_b


def predict(probs):
    best = probs.argmax(axis=1)
    best_scores = probs[np.arange(len(probs)), best]
    return [CLASSES[int(idx)] if score >= THRESHOLD else "none" for idx, score in zip(best, best_scores)]


def format_pr(tp, fp, fn):
    precision = tp / (tp + fp) if tp + fp else None
    recall = tp / (tp + fn) if tp + fn else None
    if precision is None and recall is None:
        return "-"
    p_str = "-" if precision is None else f"{precision:.2f}"
    r_str = "-" if recall is None else f"{recall:.2f}"
    return f"{p_str}/{r_str}"


def evaluate(weights, bias, vectors, gold_rows, languages):
    probs = softmax_probabilities(weights, bias, vectors)
    preds = predict(probs)
    gold = [row["label"] for row in gold_rows]

    per_lang_lines = [
        "| Language | " + " | ".join(CLASSES) + " | accuracy | support |",
        "|---|" + "---|" * len(CLASSES) + "--:|--:|",
    ]
    totals = collections.Counter()

    for language in languages:
        members = [i for i, row in enumerate(gold_rows) if row["language"] == language]
        if not members:
            continue
        cells = []
        for cls in CLASSES:
            tp = sum(1 for i in members if preds[i] == cls and gold[i] == cls)
            fp = sum(1 for i in members if preds[i] == cls and gold[i] != cls)
            fn = sum(1 for i in members if preds[i] != cls and gold[i] == cls)
            totals[cls, "tp"] += tp
            totals[cls, "fp"] += fp
            totals[cls, "fn"] += fn
            cells.append(format_pr(tp, fp, fn))
        accuracy = float(np.mean([preds[i] == gold[i] for i in members]))
        per_lang_lines.append(f"| {language} | " + " | ".join(cells) + f" | {accuracy:.3f} | {len(members)} |")

    overall_lines = [
        "| Class | Precision | Recall | F1 | Support |",
        "|---|--:|--:|--:|--:|",
    ]
    for cls in CLASSES:
        tp, fp, fn = totals[cls, "tp"], totals[cls, "fp"], totals[cls, "fn"]
        support = tp + fn
        precision = tp / (tp + fp) if tp + fp else float("nan")
        recall = tp / (tp + fn) if tp + fn else float("nan")
        if tp + fp == 0 or tp + fn == 0:
            f1 = float("nan")
        elif precision + recall == 0:
            f1 = 0.0
        else:
            f1 = 2 * precision * recall / (precision + recall)
        overall_lines.append(f"| {cls} | {precision:.3f} | {recall:.3f} | {f1:.3f} | {support} |")

    overall_accuracy = float(np.mean([p == g for p, g in zip(preds, gold)])) if gold else float("nan")

    cm_counts = collections.Counter(zip(gold, preds))
    cm_lines = [
        "| Gold \\ Pred | " + " | ".join(CLASSES) + " |",
        "|---|" + "--:|" * len(CLASSES),
    ]
    for gold_cls in CLASSES:
        row_cells = [str(cm_counts[gold_cls, pred_cls]) for pred_cls in CLASSES]
        cm_lines.append(f"| {gold_cls} | " + " | ".join(row_cells) + " |")

    return per_lang_lines, overall_lines, cm_lines, overall_accuracy


def check_reference(post):
    """The voice router's own reference sentence must embed as the phone computed it when that head was trained."""
    reference = json.loads((APP / "data" / "voiceRouterHead.json").read_text())["reference"]
    here = embed(post, [reference["text"]])[0]
    trained = np.array(reference["embedding"], dtype=np.float32)
    cosine = float(here @ (trained / np.linalg.norm(trained)))
    if cosine < 0.99:
        sys.exit(f"This server embeds the reference sentence differently from the shipped router (cosine {cosine:.4f}).")
    return f"The encoder reproduces the shipped router's reference embedding (cosine {cosine:.4f})"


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
        sys.exit("No test sentences in workout-voice-model/eval/.")
    excluded = {normalize(case["text"]) for cases in evals.values() for case in cases}
    train = load_training(excluded)
    if not train:
        sys.exit("No training sentences in workout-voice-model/data/.")
    test = [
        {"text": c["text"], "label": c["label"], "language": language}
        for language, cases in evals.items()
        for c in cases
    ]
    if args.smoke:
        train = smoke_sample(train, max_rows=400, seed=0)
        rng = np.random.default_rng(0)
        test = [test[int(i)] for i in rng.permutation(len(test))[: min(len(test), 200)]]

    build = server_build(Path(args.server))
    cache = embedding_cache(work, args.encoder_sha256, build)
    threads = max(1, min(8, (os.cpu_count() or 2) // 2))
    print(f"Server: {build}\nTraining sentences: {len(train)}, test sentences: {len(test)}")
    with llama_server(Path(args.server), Path(args.gguf), threads, work / "server.log", BATCHING) as post:
        print(check_reference(post))
        x_train = embed_cached(post, [r["text"] for r in train], cache)
        x_test = embed_cached(post, [r["text"] for r in test], cache)

    y_train = np.array([r["label"] for r in train])
    model, weights, bias = fit(x_train, y_train)
    rounded_w, rounded_b = verify_export(model, weights, bias, x_test)

    train_counts = collections.Counter(r["label"] for r in train)
    per_lang_lines, overall_lines, cm_lines, overall_accuracy = evaluate(
        rounded_w, rounded_b, x_test, test, LANGUAGES
    )
    report = "\n".join(
        [
            "# Workout voice head",
            "",
            f"Server {build}; {len(train)} training and {len(test)} test sentences; "
            f"confidence threshold {THRESHOLD} (predictions below threshold fall back to `none`); "
            f"overall test accuracy {overall_accuracy:.3f}.",
            "",
            "Training sentences per class: " + ", ".join(f"{cls} {train_counts.get(cls, 0)}" for cls in CLASSES),
            "",
            f"## Per-class, per-language precision/recall (threshold {THRESHOLD})",
            "",
            *per_lang_lines,
            "",
            f"## Overall per-class metrics (threshold {THRESHOLD})",
            "",
            *overall_lines,
            "",
            f"## Confusion matrix (gold rows x predicted columns, threshold {THRESHOLD})",
            "",
            *cm_lines,
            "",
        ]
    )

    out_dir = work / "smoke" if args.smoke else ROOT / "training" / "results"
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "REPORT.md").write_text(report, encoding="utf-8")

    head = {
        "format": "musclog-workout-voice",
        "version": 1,
        "smoke": args.smoke,
        "encoderSha256": args.encoder_sha256,
        "trainedOn": {
            "sentences": len(train),
            "perClass": dict(sorted(train_counts.items())),
        },
        "classes": CLASSES,
        "dimension": int(rounded_w.shape[1]),
        "weights": [[round(float(v), 6) for v in row] for row in rounded_w],
        "bias": [round(float(v), 6) for v in rounded_b],
    }
    head_path = out_dir / "workoutVoiceHead.json" if args.smoke else HEAD
    head_path.write_text(json.dumps(head, separators=(",", ":")) + "\n", encoding="utf-8")
    print(report)
    print(f"Wrote {head_path} and {out_dir / 'REPORT.md'}")


if __name__ == "__main__":
    main()
