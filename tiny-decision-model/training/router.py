"""Trains the voice command router and reports how well it routes. Run it through train.sh.

The router is one linear layer over multilingual-e5-small sentence embeddings. The embeddings come
from the llama.cpp build inside llama.rn, so the exported weights fit what a phone computes.
"""

import argparse
import collections
import contextlib
import datetime
import hashlib
import json
import os
import socket
import subprocess
import sys
import time
import unicodedata
import urllib.request
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from tokenizers import Tokenizer

HERE = Path(__file__).resolve().parent  # tiny-decision-model/training
DATA = HERE.parent  # the training sentences, one folder per tool
APP = DATA.parent
EVAL = HERE / "eval"
# What the app ships: the weights, and which model file it has to download for them.
HEAD = APP / "data" / "voiceRouterHead.json"
MODEL_RECORD = APP / "data" / "voiceRouterModel.json"
# Embedded here and again on the phone: a phone that gets other numbers must not use the weights.
REFERENCE = "Start my leg workout"
PREFIX = "query: "  # e5 models are trained with it; the app has to send the same.
STRENGTH = 10.0  # LogisticRegression's C.
THRESHOLDS = (0.0, 0.5, 0.8)
BATCH = 128
CHUNK = 2048  # sentences per cache file: what an interrupted run can lose.
# How llama-server batches: wide, to embed thousands of sentences.
BATCHING = ("-c", "4096", "-b", "4096", "-ub", "4096", "-np", "8")
# Questions the older cases mark "nothing", written before ask_coach existed.
ALSO_COACH = {
    "How much do I weigh?",
    "Did I write a note yesterday?",
    "What is on my weekly review?",
    "Is my progress good?",
}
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


def fit(x, labels):
    return LogisticRegression(C=STRENGTH, max_iter=3000).fit(x, labels)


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


def smoke_sample(rows):
    """About 60 sentences a tool, spread over its files."""
    grouped = collections.defaultdict(list)
    for row in rows:
        grouped[row["label"]].append(row)
    return [r for group in grouped.values() for r in group[:: max(1, len(group) // 60)][:60]]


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


def unseen_batch(rows, x, labels):
    """Trains without each tool's last batch and tests on it: where the data confuses the router."""
    held = last_batch(rows)
    if not held.any() or len(set(labels[~held])) < len(set(labels)):
        return ["", "## Unseen batch", "", "Skipped: every tool needs at least two batches."]
    predicted = fit(x[~held], labels[~held]).predict(x[held])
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
        sys.path.insert(0, str(HERE))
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

    languages = ", ".join(f"{k} {v}" for k, v in sorted(collections.Counter(r["language"] for r in rows).items()))
    report = ["# Voice command router", ""]
    if options.smoke:
        report += ["**Smoke test on a small sample: it shows the pipeline works, the numbers mean little.**", ""]
    report += [
        f"{datetime.datetime.now():%Y-%m-%d %H:%M}. Encoder `{options.gguf.name}` "
        f"({options.gguf.stat().st_size / 1e6:.0f} MB) on llama.cpp ({build.strip()}), desktop CPU, no phone.",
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
    report += against_liquid(cases, decide(probabilities, classes, 0.0))
    report += all_tools(cases, probabilities, classes)
    native_predictions = decide(head.predict_proba(x_native), classes, 0.0)
    report += by_language(cases, decide(probabilities, classes, 0.0), native, native_predictions)
    print("Testing on unseen batches", flush=True)
    report += unseen_batch(rows, x, labels)
    text = "\n".join(report) + "\n"
    (results / "REPORT.md").write_text(text)
    print()
    print(text)
    print(f"Report:  {results / 'REPORT.md'}")
    print(f"Weights: {head_path}")
    if not published:
        print("The app offers the download only once the model file is published: ./publish.sh <user>/<repository>")


if __name__ == "__main__":
    main()
