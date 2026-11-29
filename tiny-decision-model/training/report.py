"""Evaluates voice router predictions and formats the Markdown benchmark report."""

import collections
import datetime
import json
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent  # tiny-decision-model/training
EVAL = HERE / "eval"
THRESHOLDS = (0.0, 0.5, 0.8)
APP_TOOL = {
    "searchFood": "search_food",
    "copyMeal": "copy_meal",
    "logWeight": "log_weight",
    "logMeal": "log_meal",
    "addNote": "add_note",
}
# How the saved replies are marked in those benchmarks.
DOCUMENTED = {"OK": "right", "WRONG": "wrong", "MISS": "missed"}
# The shipped payloads' saved replies, and the tools each model was offered.
LIQUID = (
    ("LFM2.5-VL-450M", "liquid-450m-3tools.json", ("search_food", "copy_meal", "log_weight")),
    ("LFM2.5-1.2B", "liquid-1.2b-5tools.json", tuple(APP_TOOL.values())),
)


def decide(probabilities, classes, threshold):
    return [classes[row.argmax()] if row.max() >= threshold else "none" for row in probabilities]


def outcome(prediction, gold):
    return "right" if prediction in gold else "missed" if prediction == "none" else "wrong"


def totals(outcomes):
    counts = collections.Counter(outcomes)
    share = counts["right"] / len(outcomes)
    return f"{counts['right']} of {len(outcomes)} ({share:.0%}) | {counts['wrong']} | {counts['missed']}"


def tally(predictions, cases):
    return totals([outcome(p, c["gold"]) for p, c in zip(predictions, cases)])


def against_liquid(cases, predictions):
    """Compares with the documented replies of the models the app ships. Nothing runs them again."""
    overall = [
        "## Against the app's current models",
        "",
        "Their saved replies (`eval/liquid-*.json`), with the router offered the same tools on the same sentences. "
        "The documented score also checks arguments; the router picks tools only, so compare it with the tool "
        "choice rows.",
        "",
        "| Test | Who | Right | Wrong action | Missed |",
        "|---|---|---|--:|--:|",
    ]
    by_tool = []
    ours_by_text = {c["text"]: p for c, p in zip(cases, predictions)}
    for name, path, offered in LIQUID:
        source = EVAL / path
        if not source.is_file():
            overall.append(f"| {name}: replies not found at `{path}` | | | | |")
            continue
        rows = [r for r in json.loads(source.read_text()) if r["text"] in ours_by_text]
        gold = [(set(r["accept"]) & set(offered)) or {"none"} for r in rows]
        documented = [DOCUMENTED[r["tag"]] for r in rows]
        liquid = [outcome(APP_TOOL.get((r.get("action") or {}).get("kind"), "none"), g) for r, g in zip(rows, gold)]
        ours = [ours_by_text[r["text"]] for r in rows]
        ours = [outcome(p if p in offered else "none", g) for p, g in zip(ours, gold)]
        overall += [
            f"| {len(rows)} sentences, {len(offered)} tools | {name}, documented (tool and arguments) | {totals(documented)} |",
            f"| | {name}, tool choice | {totals(liquid)} |",
            f"| | **this router**, tool choice | {totals(ours)} |",
        ]
        by_tool += [
            "",
            f"### By tool, against {name} ({len(offered)} tools, tool choice)",
            "",
            f"| Wanted | Sentences | {name} right | wrong | Router right | wrong |",
            "|---|--:|--:|--:|--:|--:|",
        ]
        wanted = [" or ".join(sorted(g)).replace("none", "nothing") for g in gold]
        for label in sorted(set(wanted), key=lambda w: (w == "nothing", w)):
            here = [i for i, w in enumerate(wanted) if w == label]
            cells = [sum(side[i] == kind for i in here) for side in (liquid, ours) for kind in ("right", "wrong")]
            by_tool.append(f"| {label} | {len(here)} | " + " | ".join(map(str, cells)) + " |")
    return overall + by_tool


def all_tools(cases, probabilities, classes):
    lines = [
        "",
        "## All tools",
        "",
        "A command whose best score is under the threshold does nothing.",
        "",
        "| Threshold | Sentences | Right | Wrong action | Missed |",
        "|--:|---|---|--:|--:|",
    ]
    for threshold in THRESHOLDS:
        predictions = decide(probabilities, classes, threshold)
        for title, english in (("all", None), ("English", True), ("other languages", False)):
            keep = [i for i, c in enumerate(cases) if english is None or c["english"] == english]
            lines.append(
                f"| {threshold} | {title} | {tally([predictions[i] for i in keep], [cases[i] for i in keep])} |"
            )
    predictions = decide(probabilities, classes, 0.0)
    lines += ["", "Mistakes at threshold 0:", "", "| Said | Wanted | Sentence |", "|---|---|---|"]
    for case, prediction in zip(cases, predictions):
        if prediction not in case["gold"]:
            lines.append(f"| {prediction} | {' or '.join(sorted(case['gold']))} | {case['text']} |")
    return lines


def last_batch(rows):
    """Marks the highest batch of each tool in each language, where there is more than one."""
    batches = collections.defaultdict(set)
    for row in rows:
        batches[row["label"], row["language"]].add(row["batch"])
    keys = [(r["label"], r["language"]) for r in rows]
    return np.array([len(batches[k]) > 1 and r["batch"] == max(batches[k]) for k, r in zip(keys, rows)])


def by_language(cases, predictions, native, native_predictions):
    """How each language does on its own test sentences, at threshold 0; English is the older test set."""
    sets = {"en": [(c, p) for c, p in zip(cases, predictions) if c["english"]]}
    for case, prediction in zip(native, native_predictions):
        sets.setdefault(case["language"], []).append((case, prediction))
    lines = [
        "",
        "## By language",
        "",
        "`en` is the English part of the test sentences above; the other languages are `eval/native.json`.",
        "",
        "| Language | Right | Wrong action | Missed |",
        "|---|---|--:|--:|",
    ]
    for language, pairs in sets.items():
        lines.append(f"| {language} | {tally([p for _, p in pairs], [c for c, _ in pairs])} |")
    lines.append(f"| all but en | {tally(native_predictions, native)} |")
    tools = sorted({tool for c in native for tool in c["gold"]})
    languages = [language for language in sets if language != "en"]
    lines += ["", "Right, by the wanted tool:", ""]
    lines += [f"| Wanted | {' | '.join(languages)} |", "|---|" + "--:|" * len(languages)]
    for tool in tools:
        cells = []
        for language in languages:
            pairs = [(c, p) for c, p in sets[language] if tool in c["gold"]]
            cells.append(f"{sum(p in c['gold'] for c, p in pairs)}/{len(pairs)}")
        lines.append(f"| {tool} | " + " | ".join(cells) + " |")
    lines += ["", "Mistakes:", "", "| Language | Said | Wanted | Sentence |", "|---|---|---|---|"]
    for case, prediction in zip(native, native_predictions):
        if prediction not in case["gold"]:
            gold = " or ".join(sorted(case["gold"]))
            lines.append(f"| {case['language']} | {prediction} | {gold} | {case['text']} |")
    return lines


def unseen_batch(rows, x, labels, fit_fn):
    """Trains without each tool's last batch and tests on it: where the data confuses the router."""
    held = last_batch(rows)
    if not held.any() or len(set(labels[~held])) < len(set(labels)):
        return ["", "## Unseen batch", "", "Skipped: every tool needs at least two batches."]
    predicted = fit_fn(x[~held], labels[~held]).predict(x[held])
    wanted = labels[held]
    texts = [r["text"] for r, h in zip(rows, held) if h]
    languages = np.array([r["language"] for r, h in zip(rows, held) if h])
    per_language = ", ".join(
        f"{language} {(predicted[languages == language] == wanted[languages == language]).mean():.1%}"
        for language in sorted(set(languages))
    )
    lines = [
        "",
        "## Unseen batch",
        "",
        f"Trained without the last batch of each tool, then tested on those {held.sum()} sentences: "
        f"**{(predicted == wanted).mean():.1%}** right ({per_language}).",
        "",
        "| Wanted | Said | Count | Examples |",
        "|---|---|--:|---|",
    ]
    confusions = collections.defaultdict(list)
    for want, said, text in zip(wanted, predicted, texts):
        if want != said:
            confusions[(want, said)].append(text)
    for (want, said), examples in sorted(confusions.items(), key=lambda kv: -len(kv[1]))[:10]:
        shown = " / ".join(e.replace("|", " ") for e in examples[:3])
        lines.append(f"| {want} | {said} | {len(examples)} | {shown} |")
    return lines


def format_report(
    rows,
    counts,
    clashes,
    kept,
    checks,
    cases,
    native,
    probabilities,
    native_probabilities,
    classes,
    x,
    labels,
    fit_fn,
    gguf_name,
    gguf_bytes,
    build,
    smoke,
):
    """Builds the full Markdown evaluation report for a trained router."""
    languages = ", ".join(f"{k} {v}" for k, v in sorted(collections.Counter(r["language"] for r in rows).items()))
    report = ["# Voice command router", ""]
    if smoke:
        report += ["**Smoke test on a small sample: it shows the pipeline works, the numbers mean little.**", ""]
    report += [
        f"{datetime.datetime.now():%Y-%m-%d %H:%M}. Encoder `{gguf_name}` "
        f"({gguf_bytes / 1e6:.0f} MB) on llama.cpp ({build.strip()}), desktop CPU, no phone.",
        "",
        f"- Training sentences: {len(rows)} ({languages}).",
        *[f"- {name.capitalize()}: {count}." for name, count in counts.items() if name != "rows read"],
        f"- Sentences filed under two tools, left out: {len(clashes)}"
        + (": " + "; ".join(f"'{k}' ({', '.join(v)})" for k, v in list(clashes.items())[:20]) if clashes else "")
        + ".",
        *(
            [f"- Vocabulary trimmed to the app's languages: {len(kept)} word pieces kept (`vocabulary.tsv`)."]
            if kept
            else []
        ),
        *[f"- Check: {check}." for check in checks],
        "",
    ]
    predictions = decide(probabilities, classes, 0.0)
    report += against_liquid(cases, predictions)
    report += all_tools(cases, probabilities, classes)
    native_predictions = decide(native_probabilities, classes, 0.0)
    report += by_language(cases, predictions, native, native_predictions)
    print("Testing on unseen batches", flush=True)
    report += unseen_batch(rows, x, labels, fit_fn)
    return "\n".join(report) + "\n"
