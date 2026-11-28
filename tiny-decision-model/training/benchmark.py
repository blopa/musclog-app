"""Compares the full encoder with the trimmed one. Run it through train.sh --benchmark.

Each file gets a router trained on its own embeddings, exactly as train.sh would, and both read the
same sentences: the test sentences, the training sentences (always scored by weights that did not see
them), misspelled test sentences and commands naming unusual foods. It also times both on this
machine. Nothing the app ships is written, only the report.
"""

import argparse
import collections
import datetime
import hashlib
import json
import os
import random
import statistics
import time
from pathlib import Path

import numpy as np
from sklearn.model_selection import StratifiedKFold
from tokenizers import Tokenizer

import router
from trim import read_vocabulary

KINDS = ("full", "trimmed")
FOLDS = 5
TYPOS = 20  # misspelled versions tried per test sentence
IDENTICAL_STEP = 15  # every how manyth training sentence is read one at a time
# Speed: the app's context size, a phone-like number of threads.
SPEED_FLAGS = ("-c", "512", "-b", "512", "-ub", "512", "-np", "1")
SPEED_THREADS = 4
SPEED_ROUNDS = 12
SPEED_SENTENCES = 40
SETUPS = (("Mapped file (llama.cpp's default)", ()), ("Read into memory (`--no-mmap`)", ("--no-mmap",)))
# Foods and brands the vocabulary was not chosen from, put into commands in the app's ten languages.
# Written for this benchmark and not checked by native speakers.
NAMES = """Quinoa Gochujang Tteokbokki Pho Okonomiyaki Huel Ovomaltine Chocomel Brinta Paçoca Requeijão
Köttbullar Jollof Fufu Injera Ceviche Arepa Poutine Haggis Natto Surströmming Lahmacun Menemen Żurek Bigos
Oscypek Burrata Bresaola Weißwurst Leberkäse Kouign-amann Rillettes Churrasco Brigadeiro Salmorejo
Zwiebelkuchen Yfood Alpro MyProtein Gatorade Skyr Kimchi Bibimbap Shakshuka Hagelslag Stroopwafel""".split()
WANTED = ("search_food", "log_meal", "ask_coach")  # what each template of a language asks for
TEMPLATES = {
    "en": ("Search for {}", "Log 200 grams of {} for lunch", "Is {} good for building muscle?"),
    "es": ("Busca {}", "Registra 200 gramos de {} en el almuerzo", "¿Es bueno {} para ganar músculo?"),
    "pt": ("Procure {}", "Registre 200 gramas de {} no almoço", "{} é bom para ganhar músculo?"),
    "nl": ("Zoek {}", "Log 200 gram {} als lunch", "Is {} goed voor spieropbouw?"),
    "ru": ("Найди {}", "Запиши 200 граммов {} на обед", "Полезен ли {} для набора мышц?"),
    "de": ("Suche nach {}", "Trage 200 Gramm {} zum Mittagessen ein", "Ist {} gut für den Muskelaufbau?"),
    "fr": ("Cherche {}", "Ajoute 200 grammes de {} au déjeuner", "Est-ce que {} aide à prendre du muscle ?"),
    "it": ("Cerca {}", "Registra 200 grammi di {} a pranzo", "{} fa bene per la massa muscolare?"),
    "pl": ("Wyszukaj {}", "Zapisz 200 gramów {} na obiad", "Czy {} pomaga budować mięśnie?"),
    "tr": ("{} ara", "Öğle yemeğine 200 gram {} ekle", "{} kas yapmak için iyi mi?"),
}
LABELS = {"training": "training", "test": "test", "typos": "misspelled", "names": "food name"}
HEADER = "| Sentences | Count | Full right | Trimmed right | Only full right | Only trimmed right | Difference, points (95%) |"
RULE = "| --- | --: | --: | --: | --: | --: | --- |"


def misspell(text, rng):
    """One or two words with a letter swapped, dropped, doubled or replaced; None without such a word."""
    words = text.split(" ")
    candidates = [i for i, w in enumerate(words) if len(w) >= 4 and w.isalpha()]
    if not candidates:
        return None
    letters = [c for c in text.lower() if c.isalpha()]
    for i in rng.sample(candidates, min(len(candidates), rng.choice((1, 2)))):
        word = words[i]
        at = rng.randrange(1, len(word) - 1)
        kind = rng.choice(("swap", "drop", "double", "replace"))
        if kind == "swap":
            word = word[:at] + word[at + 1] + word[at] + word[at + 2 :]
        elif kind == "drop":
            word = word[:at] + word[at + 1 :]
        elif kind == "double":
            word = word[:at] + word[at] + word[at:]
        else:
            word = word[:at] + rng.choice(letters) + word[at + 1 :]
        words[i] = word
    return " ".join(words)


def misspelled(cases, per_sentence):
    """(text, index of the test sentence it came from), each text once and none a test sentence."""
    rng = random.Random(1234)
    seen = {c["text"] for c in cases}
    found = []
    for index, case in enumerate(cases):
        for _ in range(per_sentence):
            text = misspell(case["text"], rng)
            if text and text not in seen:
                seen.add(text)
                found.append((text, index))
    return found


def compare(title, right, keep=None):
    """A table row for two routers on the same sentences. The interval treats sentences as independent."""
    full, trimmed = (right[kind] if keep is None else right[kind][keep] for kind in KINDS)
    count = len(full)
    if not count:
        return f"| {title} | 0 | | | | | |"
    only_full = int((full & ~trimmed).sum())
    only_trimmed = int((trimmed & ~full).sum())
    difference = (only_trimmed - only_full) / count
    spread = 1.96 * np.sqrt(only_full + only_trimmed - (only_trimmed - only_full) ** 2 / count) / count
    return (
        f"| {title} | {count} | {full.mean():.2%} ({full.sum()}) | {trimmed.mean():.2%} ({trimmed.sum()}) "
        f"| {only_full} | {only_trimmed} | {100 * difference:+.2f} "
        f"({100 * (difference - spread):+.2f} to {100 * (difference + spread):+.2f}) |"
    )


def embed_all(post, texts):
    return np.concatenate([router.embed(post, texts[i : i + router.BATCH]) for i in range(0, len(texts), router.BATCH)])


def memory(pid):
    """The server's resident memory and the part that is not the mapped model or libraries, in MB."""
    fields = dict(line.split(":", 1) for line in Path(f"/proc/{pid}/status").read_text().splitlines() if ":" in line)
    return tuple(int(fields[name].split()[0]) * 1024 / 1e6 for name in ("VmRSS", "RssAnon"))


def timed_run(server, gguf, flags, texts, log):
    """Start to ready, each sentence alone, and the memory held afterwards."""
    started = time.perf_counter()
    with router.llama_server(server, gguf, SPEED_THREADS, log, (*SPEED_FLAGS, *flags), poll=0.005) as post:
        load = (time.perf_counter() - started) * 1000
        latencies = []
        for text in texts:
            at = time.perf_counter()
            router.embed(post, [text])
            latencies.append((time.perf_counter() - at) * 1000)
        used = memory(post.pid)
    return load, latencies, used


def speed(options, files, texts, rounds):
    """Rounds alternate between the files, so other work on the machine slows both alike."""
    before = os.getloadavg()[0]
    lines = [
        "| Setup | Encoder | Start to ready, median | One sentence, median | 95th percentile | Memory | Without mapped files |",
        "| --- | --- | --: | --: | --: | --: | --: |",
    ]
    rng = random.Random(7)
    log = options.work / "server-speed.log"
    for title, flags in SETUPS:
        runs = {kind: [] for kind in KINDS}
        for kind in KINDS:
            timed_run(options.server, files[kind], flags, texts[:1], log)  # not counted: first start
        for number in range(rounds):
            sample = rng.sample(texts, min(SPEED_SENTENCES, len(texts)))
            for kind in KINDS if number % 2 == 0 else KINDS[::-1]:
                runs[kind].append(timed_run(options.server, files[kind], flags, sample, log))
        for kind in KINDS:
            latencies = sorted(value for _, values, _ in runs[kind] for value in values)
            lines.append(
                f"| {title} | {kind} | {statistics.median(r[0] for r in runs[kind]):.0f} ms "
                f"| {statistics.median(latencies):.1f} ms | {latencies[int(0.95 * len(latencies))]:.1f} ms "
                f"| {statistics.median(r[2][0] for r in runs[kind]):.0f} MB "
                f"| {statistics.median(r[2][1] for r in runs[kind]):.0f} MB |"
            )
    return [
        "## Speed and memory",
        "",
        f"Desktop llama-server, {SPEED_THREADS} threads, {rounds} alternating rounds, memory after the sentences. "
        f"The machine's load average was {before:.1f} before and {os.getloadavg()[0]:.1f} after "
        f"(it has {os.cpu_count()} logical processors); other work changes the absolute times.",
        "",
        *lines,
    ]


def main():
    parser = argparse.ArgumentParser()
    for name in ("server", "full", "trimmed", "model", "work", "vocabulary"):
        parser.add_argument(f"--{name}", type=Path, required=True)
    parser.add_argument("--smoke", action="store_true", help="a small sample, to test the pipeline")
    options = parser.parse_args()

    files = {"full": options.full, "trimmed": options.trimmed}
    digests = {kind: hashlib.sha256(path.read_bytes()).hexdigest() for kind, path in files.items()}
    build = router.server_build(options.server)
    kept = set(read_vocabulary(options.vocabulary)[0])
    tokenizer = Tokenizer.from_file(str(options.model / "tokenizer.json"))

    def removed(texts):
        """Which sentences need a word piece the trimmed vocabulary dropped."""
        encodings = tokenizer.encode_batch([router.PREFIX + t for t in texts])
        return np.array([not kept.issuperset(e.ids) for e in encodings])

    cases = router.load_test()
    test_texts = [c["text"] for c in cases]
    rows, _, _ = router.load_training(
        Path(os.environ.get("ROUTER_DATA", router.DATA)), {router.normalize(t) for t in test_texts}
    )
    if options.smoke:
        rows = router.smoke_sample(rows)
    labels = np.array([r["label"] for r in rows])
    noisy = misspelled(cases, 2 if options.smoke else TYPOS)
    named = [
        (template.format(name), language, WANTED[number], name)
        for language, templates in TEMPLATES.items()
        for number, template in enumerate(templates)
        for name in NAMES
    ]
    sets = {
        "training": [r["text"] for r in rows],
        "test": test_texts,
        "typos": [text for text, _ in noisy],
        "names": [row[0] for row in named],
    }
    hit = {name: removed(texts) for name, texts in sets.items()}
    # Sentences whose pieces were all kept, read one at a time as the phone does.
    sampled = sets["test"] + sets["training"][:: 1 if options.smoke else IDENTICAL_STEP] + sets["names"]
    alike = [text for text, dropped in zip(sampled, removed(sampled)) if not dropped]

    vectors, single = {}, {}
    for kind, path in files.items():
        print(f"Embedding with the {kind} encoder", flush=True)
        log = options.work / f"server-{kind}.log"
        with router.llama_server(options.server, path, router.default_threads(), log) as post:
            cache = router.embedding_cache(options.work, digests[kind], build)
            vectors[kind] = {"training": router.embed_cached(post, sets["training"], cache)}
            for name in ("test", "typos", "names"):
                vectors[kind][name] = embed_all(post, sets[name])
            single[kind] = np.concatenate([router.embed(post, [text]) for text in alike])

    print("Training and comparing", flush=True)
    classes, picks, shares = None, {}, {}
    for kind in KINDS:
        head = router.fit(vectors[kind]["training"], labels)
        classes = head.classes_
        shares[kind] = {name: head.predict_proba(vectors[kind][name]) for name in ("test", "typos", "names")}
        picks[kind] = {name: classes[value.argmax(1)] for name, value in shares[kind].items()}
        picks[kind]["training"] = np.empty(len(rows), dtype=classes.dtype)
    folds = StratifiedKFold(FOLDS, shuffle=True, random_state=0)
    for number, (train, held) in enumerate(folds.split(vectors["full"]["training"], labels), 1):
        for kind in KINDS:
            x = vectors[kind]["training"]
            picks[kind]["training"][held] = router.fit(x[train], labels[train]).predict(x[held])
        print(f"  split {number} of {FOLDS}", flush=True)

    gold = {
        "test": [c["gold"] for c in cases],
        "typos": [cases[index]["gold"] for _, index in noisy],
        "names": [{row[2]} for row in named],
        "training": [{label} for label in labels],
    }
    right = {
        name: {kind: np.array([p in g for p, g in zip(picks[kind][name], gold[name])]) for kind in KINDS}
        for name in sets
    }
    last = router.last_batch(rows)
    unseen = {}
    for kind in KINDS:
        x = vectors[kind]["training"]
        unseen[kind] = (
            router.fit(x[~last], labels[~last]).predict(x[last]) == labels[last] if last.any() else np.array([], bool)
        )

    english = np.array([c["english"] for c in cases])
    record = json.loads(router.MODEL_RECORD.read_text())
    sizes = {kind: path.stat().st_size / 1e6 for kind, path in files.items()}
    report = ["# Voice router: full against trimmed encoder", ""]
    if options.smoke:
        report += ["**Smoke test on a small sample: it shows the pipeline works, the numbers mean little.**", ""]
    report += [
        f"{datetime.datetime.now():%Y-%m-%d %H:%M}. llama.cpp ({build.strip()}), desktop CPU, no phone. "
        f"Full `{options.full.name}` ({sizes['full']:.0f} MB) against `{options.trimmed.name}` "
        f"({sizes['trimmed']:.0f} MB, {len(kept)} word pieces), which "
        f"{'is' if record['sha256'] == digests['trimmed'] else 'is **not**'} the file "
        "`data/voiceRouterModel.json` names. Each has weights trained on its own embeddings of "
        f"{len(rows)} sentences. Written by `train.sh --benchmark`.",
        "",
        "## Accuracy",
        "",
        HEADER,
        RULE,
        compare("Test sentences (never trained on)", right["test"]),
        compare("Test sentences, English", right["test"], english),
        compare("Test sentences, other languages", right["test"], ~english),
        compare(f"Training sentences, {FOLDS} splits, each scored unseen", right["training"]),
        compare("Each tool's last batch, held out", unseen),
        compare("Misspelled test sentences", right["typos"]),
        compare("Unusual food names, ten languages", right["names"]),
        "",
        "## Sentences that need a removed word piece",
        "",
        "Only these can read differently. Needing one: "
        + ", ".join(f"{hit[n].sum()} of {len(hit[n])} {LABELS[n]} sentences ({hit[n].mean():.1%})" for n in sets)
        + ".",
        "",
        HEADER,
        RULE,
    ]
    mixed = ("training", "typos", "names")
    for name in mixed:
        report.append(compare(f"{LABELS[name].capitalize()} sentences", right[name], hit[name]))
    pooled = {kind: np.concatenate([right[n][kind][hit[n]] for n in mixed]) for kind in KINDS}
    report.append(compare("All three", pooled))
    names_hit = collections.Counter(row[3] for row, dropped in zip(named, hit["names"]) if dropped)
    lost = [
        i
        for i in np.flatnonzero(hit["names"])
        if right["names"]["full"][i] and not right["names"]["trimmed"][i]
    ]
    report += [
        "",
        "The food names that need one: "
        + (", ".join(f"{name} ({count} sentences)" for name, count in names_hit.items()) or "none")
        + ". Sentences that share a name are not independent, so the interval is too narrow for them.",
    ]
    if lost:
        report += ["", "Right with the full encoder and wrong with the trimmed one:", ""]
        report += ["| Sentence | Wanted | Full (share) | Trimmed said (share) |", "| --- | --- | --: | --- |"]
        for i in lost:
            report.append(
                f"| {named[i][0]} | {named[i][2]} | {shares['full']['names'][i].max():.2f} "
                f"| {picks['trimmed']['names'][i]} ({shares['trimmed']['names'][i].max():.2f}) |"
            )

    same = np.all(single["full"] == single["trimmed"], axis=1)
    report += [
        "",
        "## Same pieces, same numbers",
        "",
        f"Read one at a time, {same.sum()} of {len(same)} sentences whose pieces were all kept gave "
        "bit-identical vectors.",
    ]
    for name in mixed:
        if hit[name].any():
            cosine = (vectors["full"][name][hit[name]] * vectors["trimmed"][name][hit[name]]).sum(1)
            report.append(
                f"Cosine between the two for {LABELS[name]} sentences that need a removed piece: "
                f"median {np.median(cosine):.4f}, lowest {cosine.min():.4f}."
            )

    different = np.flatnonzero(picks["full"]["test"] != picks["trimmed"]["test"])
    report += ["", "## Test sentences routed differently", ""]
    if len(different):
        report += ["| Sentence | Wanted | Full (share) | Trimmed (share) |", "| --- | --- | --- | --- |"]
        for i in different:
            report.append(
                f"| {test_texts[i]} | {' or '.join(sorted(gold['test'][i]))} "
                f"| {picks['full']['test'][i]} ({shares['full']['test'][i].max():.2f}) "
                f"| {picks['trimmed']['test'][i]} ({shares['trimmed']['test'][i].max():.2f}) |"
            )
    else:
        report.append("None.")

    languages = np.array([row[1] for row in named])
    report += ["", "## Unusual food names by language", "", HEADER, RULE]
    report += [compare(language, right["names"], languages == language) for language in TEMPLATES]

    print("Timing", flush=True)
    report += ["", *speed(options, files, test_texts, 2 if options.smoke else SPEED_ROUNDS)]
    report += [
        "",
        "## Not covered",
        "",
        "- No phone, and no real speech recognition output.",
        "- The misspellings are generated; the food name sentences were written for this benchmark and no "
        "native speaker checked them.",
        "- Many training sentences resemble each other, so their scores flatter both. The comparison stays fair.",
    ]

    folder = options.work / "smoke" if options.smoke else router.HERE / "results"
    folder.mkdir(parents=True, exist_ok=True)
    text = "\n".join(report) + "\n"
    (folder / "BENCHMARK.md").write_text(text)
    print()
    print(text)
    print(f"Report: {folder / 'BENCHMARK.md'}")


if __name__ == "__main__":
    main()
