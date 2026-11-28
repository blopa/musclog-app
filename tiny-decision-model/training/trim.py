"""Shrinks the router's encoder to the word pieces Musclog's languages use. Run it through train.sh --trim.

multilingual-e5-small reads 100 languages through one table of 250,037 word pieces, and that table is
102 MB of the 132 MB GGUF. The app speaks ten languages in two scripts. This keeps the pieces that the
app's own text, the most common words of each app language, numbers, punctuation and the Latin and
Cyrillic letters need, and writes a GGUF holding only those rows.

Nothing else changes. A kept row keeps its exact bytes and the transformer is untouched, so a sentence
whose pieces were all kept gets exactly the numbers of the full model: taking away pieces that the best
split did not use cannot change the best split. A word that needed a removed piece is split into smaller
pieces that are still there, which moves its numbers a little.

    trim.py choose --tokenizer <model>/tokenizer.json --words <dir> --per-language N --out vocabulary.tsv
    trim.py write <llama.cpp source> --gguf <full.gguf> --tokenizer <tokenizer.json> \
        --vocabulary vocabulary.tsv --out <trimmed.gguf>

`choose` decides which pieces stay and writes them to vocabulary.tsv, which is committed: retraining
reuses it, so a new translation does not give phones a new encoder to download. `write` applies it.
The training and test sentences are never used to choose, so train.sh's tokenizer check on them stays
an honest measure of what trimming changed.
"""

import argparse
import glob
import json
import sys
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent  # tiny-decision-model/training
APP = HERE.parents[1]
PREFIX = "query: "  # router.py sends it before every sentence
SPACE = "▁"  # SentencePiece's word-start mark
HELD_OUT = 5000  # words per language after the chosen ones, to estimate coverage
HEADER = "# "


def strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for item in value.values():
            yield from strings(item)
    elif isinstance(value, list):
        for item in value:
            yield from strings(item)


def app_text():
    """What the app itself writes: its copy in every language, exercises, foods and programmes."""

    def read(pattern):
        paths = sorted(glob.glob(str(APP / pattern)))
        if not paths:
            sys.exit(f"Nothing matches {pattern}: run this from the Musclog repository")
        return [json.loads(Path(p).read_text(encoding="utf-8")) for p in paths]

    texts = [s for document in read("lang/locales/*/*.json") for s in strings(document)]
    for document in read("data/exercises[A-Z]*.json"):  # the per-language copy, not exercisesData.json
        texts += [e[k] for e in document for k in ("name", "description") if e.get(k)]
    foods = ("data/foundationFoods*.json", "data/usda_foundation_foods.json", "data/common_foundation_foods.json")
    for pattern in foods:
        for document in read(pattern):
            texts += [e[k] for e in document for k in ("name", "description") if e.get(k)]
    texts += [s for document in read("data/workoutTemplates[A-Z]*.json") for s in strings(document)]
    return [t for t in texts if t.strip()]


def word_lists(directory):
    """The OpenSubtitles frequency lists (FrequencyWords), most common first."""
    lists = {}
    for path in sorted(Path(directory).glob("*_50k.txt")):
        lists[path.stem.removesuffix("_50k")] = [
            line.split(" ")[0] for line in path.read_text(encoding="utf-8").splitlines() if line.strip()
        ]
    if not lists:
        sys.exit(f"No *_50k.txt word lists in {directory}")
    return lists


def spoken_forms(words):
    # Speech recognition capitalizes the start of a sentence and names; the lists are lower case.
    return [form for word in words for form in dict.fromkeys((word, word[:1].upper() + word[1:]))]


def encode_ids(tokenizer, texts):
    found = set()
    for start in range(0, len(texts), 4096):
        for encoding in tokenizer.encode_batch(texts[start : start + 4096], add_special_tokens=False):
            found.update(encoding.ids)
    return found


def core(piece):
    return piece.replace(SPACE, "")


def wanted_script(character):
    name = unicodedata.name(character, "")
    if name.startswith(("LATIN", "CYRILLIC")):
        return True
    # Digits, punctuation, symbols and spaces, below the CJK blocks.
    return unicodedata.category(character)[0] in "NPSZ" and ord(character) < 0x3000


def by_rule(vocabulary):
    """Pieces kept whatever the text: every number, punctuation run and single Latin or Cyrillic letter."""
    kept = set()
    for piece, index in vocabulary.items():
        text = core(piece)
        if not text:
            continue
        numeric = text.isascii() and any(c.isdigit() for c in text) and all(c.isdigit() or c in ".,:/-%" for c in text)
        punctuation = all(unicodedata.category(c)[0] in "PSZ" and ord(c) < 0x3000 for c in text)
        letter = len(text) == 1 and wanted_script(text)
        if numeric or punctuation or letter:
            kept.add(index)
    return kept


def escape(piece):
    return json.dumps(piece, ensure_ascii=False)[1:-1]


def read_vocabulary(path):
    """The kept original ids, ascending, and their pieces as written."""
    ids, pieces = [], []
    for number, line in enumerate(Path(path).read_text(encoding="utf-8").splitlines(), 1):
        if not line or line.startswith(HEADER):
            continue
        index, _, piece = line.partition("\t")
        if not index.isdigit():
            sys.exit(f"{path}:{number}: not '<id><tab><piece>'")
        ids.append(int(index))
        pieces.append(json.loads(f'"{piece}"'))
    if ids != sorted(set(ids)) or not ids:
        sys.exit(f"{path}: the ids must be unique and ascending")
    return ids, pieces


def choose(options):
    from tokenizers import Tokenizer

    tokenizer = Tokenizer.from_file(str(options.tokenizer))
    vocabulary = tokenizer.get_vocab(with_added_tokens=True)
    total = max(vocabulary.values()) + 1
    special = {vocabulary[t] for t in ("<s>", "<pad>", "</s>", "<unk>", "<mask>") if t in vocabulary}

    lists = word_lists(options.words)
    sources = {
        "special tokens and the query prefix": special | encode_ids(tokenizer, [PREFIX]),
        "numbers, punctuation, Latin and Cyrillic letters": by_rule(vocabulary),
        "the app's copy, exercises, foods and programmes": encode_ids(tokenizer, app_text()),
        f"the {options.per_language} most common words of each language": set().union(
            *(encode_ids(tokenizer, spoken_forms(words[: options.per_language])) for words in lists.values())
        ),
    }
    kept = sorted(set().union(*sources.values()))
    kept_set = set(kept)
    pieces = {index: piece for piece, index in vocabulary.items()}

    coverage = []
    for language, words in lists.items():
        held = spoken_forms(words[options.per_language : options.per_language + HELD_OUT])
        if not held:
            continue
        encodings = tokenizer.encode_batch(held, add_special_tokens=False)
        same = sum(all(i in kept_set for i in e.ids) for e in encodings)
        coverage.append(f"{language} {same / len(held):.1%}")

    estimate = 23.6e6 + len(kept) * 435  # transformer and positions, then a Q8_0 row plus its tokenizer entry
    lines = [
        f"{HEADER}Word pieces of multilingual-e5-small that the trimmed encoder keeps. Written by trim.py choose;",
        f"{HEADER}train.sh --trim reuses this file. Delete it, or set ROUTER_CHOOSE_VOCABULARY=1, to choose again.",
        f"{HEADER}Kept {len(kept)} of {total} (a q8_0 file of about {estimate / 1e6:.0f} MB). Each source alone:",
        *[f"{HEADER}  {name}: {len(ids)}" for name, ids in sources.items()],
        f"{HEADER}Words {options.per_language + 1} to {options.per_language + HELD_OUT} of each list that keep "
        f"their split: {', '.join(coverage)}",
        f"{HEADER}<original id><tab><piece, JSON-escaped>",
        *[f"{index}\t{escape(pieces[index])}" for index in kept],
    ]
    options.out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    for line in lines[2 : 4 + len(sources)]:  # the counts and the coverage
        print(line.removeprefix(HEADER))


def write(options):
    sys.path.insert(0, str(Path(options.source).resolve() / "gguf-py"))
    import gguf
    import numpy as np
    from tokenizers import Tokenizer

    kept, pieces = read_vocabulary(options.vocabulary)
    vocabulary = Tokenizer.from_file(str(options.tokenizer)).get_vocab(with_added_tokens=True)
    by_id = {index: piece for piece, index in vocabulary.items()}
    for index, piece in zip(kept, pieces):
        if by_id.get(index) != piece:
            sys.exit(f"{options.vocabulary}: id {index} is {by_id.get(index)!r} in the tokenizer, not {piece!r}")

    reader = gguf.GGUFReader(options.gguf, "r")
    tokens = reader.get_field(gguf.Keys.Tokenizer.LIST).contents()
    types = reader.get_field(gguf.Keys.Tokenizer.TOKEN_TYPE).contents()
    if kept[-1] >= len(tokens):
        sys.exit(f"{options.vocabulary} names id {kept[-1]}, but {options.gguf} has {len(tokens)} tokens")
    for index, piece in zip(kept, pieces):
        if types[index] == gguf.TokenType.NORMAL and tokens[index] != piece:
            sys.exit(f"{options.gguf}: token {index} is {tokens[index]!r}, the tokenizer says {piece!r}")
    new_id = {old: new for new, old in enumerate(kept)}

    arch = reader.get_field(gguf.Keys.General.ARCHITECTURE).contents()
    partial = options.out.with_name(options.out.name + ".partial")
    writer = gguf.GGUFWriter(partial, arch=arch, endianess=reader.endianess)
    subset = {gguf.Keys.Tokenizer.LIST, gguf.Keys.Tokenizer.SCORES, gguf.Keys.Tokenizer.TOKEN_TYPE}
    for field in reader.fields.values():
        replaced = (gguf.Keys.General.ARCHITECTURE, gguf.Keys.General.DESCRIPTION)
        if field.name in replaced or field.name.startswith("GGUF."):
            continue
        value_type = field.types[0]
        sub_type = field.types[-1] if value_type == gguf.GGUFValueType.ARRAY else None
        value = field.contents()
        if field.name in subset:
            value = [value[i] for i in kept]
        elif field.name.startswith("tokenizer.ggml.") and field.name.endswith("_token_id"):
            if value not in new_id:
                sys.exit(f"{options.vocabulary} drops {field.name} ({value}); choose again")
            value = new_id[value]
        writer.add_key_value(field.name, value, value_type, sub_type=sub_type)
    writer.add_key_value(
        gguf.Keys.General.DESCRIPTION,
        f"multilingual-e5-small keeping {len(kept)} of {len(tokens)} word pieces, those of the ten languages of "
        "Musclog; every kept piece and the rest of the model are unchanged",
        gguf.GGUFValueType.STRING,
    )

    rows = np.array(kept)
    tensors = []
    for tensor in reader.tensors:
        data = tensor.data
        if tensor.name == "token_embd.weight":
            if data.shape[0] != len(tokens):
                sys.exit(f"token_embd.weight has {data.shape[0]} rows for {len(tokens)} tokens")
            data = np.ascontiguousarray(data[rows])
        elif len(tokens) in data.shape:
            sys.exit(f"{tensor.name} has a dimension of the vocabulary size; this script does not know how to cut it")
        tensors.append((tensor, data))
        writer.add_tensor_info(tensor.name, data.shape, data.dtype, data.nbytes, tensor.tensor_type)
    writer.write_header_to_file()
    writer.write_kv_data_to_file()
    writer.write_ti_data_to_file()
    for tensor, data in tensors:
        writer.write_tensor_data(data, tensor_endianess=reader.endianess)
    writer.close()

    # Read the result back: the right tokens, and every kept row byte for byte.
    check = gguf.GGUFReader(partial, "r")
    if check.get_field(gguf.Keys.Tokenizer.LIST).contents() != [tokens[i] for i in kept]:
        sys.exit("The written vocabulary is not the chosen one")
    original = next(t for t in reader.tensors if t.name == "token_embd.weight").data
    written = next(t for t in check.tensors if t.name == "token_embd.weight").data
    if not np.array_equal(written, original[rows]):
        sys.exit("The written embedding rows differ from the original ones")
    for before, after in zip(reader.tensors, check.tensors):
        if before.name != "token_embd.weight" and not np.array_equal(before.data, after.data):
            sys.exit(f"{before.name} changed while copying")
    partial.replace(options.out)
    print(
        f"Wrote {options.out.name}: {len(kept)} of {len(tokens)} word pieces, "
        f"{options.out.stat().st_size / 1e6:.1f} MB (from {Path(options.gguf).stat().st_size / 1e6:.1f} MB)"
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    steps = parser.add_subparsers(dest="step", required=True)
    pick = steps.add_parser("choose", help="decide which word pieces stay")
    pick.add_argument("--tokenizer", type=Path, required=True)
    pick.add_argument("--words", type=Path, required=True, help="folder with the <language>_50k.txt lists")
    pick.add_argument("--per-language", type=int, default=20000)
    pick.add_argument("--out", type=Path, required=True)
    apply = steps.add_parser("write", help="write the trimmed GGUF")
    apply.add_argument("source", type=Path, help="llama.cpp source, for its gguf-py")
    apply.add_argument("--gguf", type=Path, required=True)
    apply.add_argument("--tokenizer", type=Path, required=True)
    apply.add_argument("--vocabulary", type=Path, required=True)
    apply.add_argument("--out", type=Path, required=True)
    options = parser.parse_args()
    if options.step == "choose":
        if not 0 < options.per_language <= 50000:
            sys.exit("--per-language must be between 1 and 50000 (the lists hold 50,000 words)")
        choose(options)
    else:
        write(options)


if __name__ == "__main__":
    main()
