# Tiny decision model: Musclog's voice command router

When someone speaks a command in [Musclog](https://github.com/blopa/musclog-app), this picks what they
asked for: log a meal, search a food, start a workout, open the camera, ask the coach, or nothing at all.

It is not a language model. It is **one linear layer** (12 classes × 384 numbers) over the embeddings of
[`multilingual-e5-small`](https://huggingface.co/intfloat/multilingual-e5-small), run on the phone by
llama.cpp through llama.rn. A language model is only asked afterwards, for the details of the chosen action.

The context router for the coach is a separate folder, [`coach-context-model/`](../coach-context-model/README.md). It
stays outside this folder on purpose: the trainer here reads every folder of the repository root as a tool.

## Results

Tool choice only, on desktop llama.cpp b10256, against the saved replies of the on-device language models
Musclog ships, offered the same tools on the same sentences:

| Sentences and tools | Router right (wrong actions) | Language model right (wrong actions) |
| ------------------- | ---------------------------- | ------------------------------------ |
| 83, 3 tools         | 78 (4)                       | LFM2.5-VL-450M: 63 (16)              |
| 160, 5 tools        | 154 (6)                      | LFM2.5-1.2B: 124 (21)                |

With all eleven tools it gets 244 of 259, and 98 of the 101 non-English ones although it was trained on
English only. The [full report](training/results/REPORT.md) lists every mistake and where the training
data confuses it. These are the numbers of the shipped, [trimmed encoder](#the-trimmed-encoder);
the [benchmark](training/results/BENCHMARK.md) compares it with the full one.

**Limits:** the test sentences are few and typed, not real speech; the meal, day or food of a command is
not part of these numbers; nothing here was measured on a phone.

## Folders

| Path                            | Contents                                                                                                                        |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `<tool>/<language>/*.jsonl`     | training sentences, one `{"text", "tool", "batch"}` per line, written by GPT and Gemini; `cant_determine/` is trained as `none` |
| `merge-datasets.mjs`            | merges and de-duplicates the sentences of each tool into `<tool>/<language>.json` (not needed for training)                     |
| `training/`                     | the training, benchmark, publishing and conversion scripts                                                                      |
| `training/eval/`                | the test sentences (never trained on) and the language models' saved replies to them                                            |
| `training/eval/native.json`     | 67 test sentences for each of the nine other app languages, scored per language                                                 |
| `training/results/REPORT.md`    | the report of the shipped weights                                                                                               |
| `training/results/BENCHMARK.md` | the full encoder against the trimmed one, written by `--benchmark`                                                              |
| `training/vocabulary.tsv`       | the word pieces a trimmed encoder keeps (below); written by the first trimmed run and reused after that                         |
| `../data/voiceRouterHead.json`  | the shipped weights, written by training                                                                                        |
| `../data/voiceRouterModel.json` | the encoder file the app downloads: where it is published, size and checksum                                                    |

## Train

Linux, with [`uv`](https://docs.astral.sh/uv/) and `curl`:

```bash
tiny-decision-model/training/train.sh --smoke   # a small sample, to check the setup
tiny-decision-model/training/train.sh           # everything, as shipped
```

The first run downloads Python packages, the llama.cpp b10256 source and server, and the encoder, about
1.9 GB in `~/.cache/musclog-voice-router` (change with `ROUTER_WORK`). A full run takes a few minutes on a
laptop CPU. It can be stopped and started again: finished downloads and embeddings are kept, and only new
sentences are embedded.

It converts the encoder to GGUF, trims it, checks the result against the original model, embeds every
sentence, fits a logistic regression and writes the weights and the report. `--smoke` writes into the cache
folder only.

The shipped weights belong to the trimmed encoder. `--full` trains on the whole 132 MB file instead and
writes that one's weights and record into `data/`, so it has to be published before the app can use it.

### The trimmed encoder

102 MB of the 132 MB file is the table of 250,037 word pieces for 100 languages. Training
(`training/trim.py`) keeps the 67,342 pieces the app's ten languages use and removes the rest. The kept
pieces come from the app's own copy, exercises, foods and programmes, the 20,000 most common words of each
language in the [FrequencyWords](https://github.com/hermitdave/FrequencyWords) OpenSubtitles lists (and
their capitalized forms), and every number, punctuation mark and Latin or Cyrillic letter. The training
and test sentences are never used to choose, so the tokenizer check stays honest. Each kept row keeps its
exact bytes and the transformer is untouched, so a sentence whose pieces were all kept gets exactly the
full model's numbers: all 249 test sentences gave identical vectors on llama.cpp b10256. A word that needed
a removed piece (mostly misspellings and rare food names) is split into smaller pieces, which moves its
numbers a little. The report counts those sentences.

The first run writes `training/vocabulary.tsv` (commit it with the weights). Later runs reuse
it, so retraining does not give phones a new encoder to download just because a translation changed.

| Variable                   | Default                                                                    |
| -------------------------- | -------------------------------------------------------------------------- |
| `ROUTER_DATA`              | this folder                                                                |
| `ROUTER_WORK`              | `~/.cache/musclog-voice-router`                                            |
| `ROUTER_THREADS`           | half the logical processors, at most 8                                     |
| `ROUTER_OUTTYPE`           | `q8_0` (`f16` to compare)                                                  |
| `LLAMA_SERVER`             | the downloaded llama.cpp b10256 `llama-server`                             |
| `ROUTER_TRIM_WORDS`        | `20000` common words per language when choosing (10,000 gives about 50 MB) |
| `ROUTER_CHOOSE_VOCABULARY` | unset; `1` chooses again and replaces `vocabulary.tsv`                     |

Re-run `train.sh` after changing the sentences or llama.rn's llama.cpp build. After changing the vocabulary or
that build, run `--benchmark` and record the result in `docs/RESEARCH.md` → Voice router. Never hand-edit
`data/voiceRouterHead.json` or `data/voiceRouterModel.json`.

## Compare the two encoders

```bash
tiny-decision-model/training/train.sh --benchmark --smoke   # a small sample, to check the setup
tiny-decision-model/training/train.sh --benchmark           # everything
```

It trains a router for the full file and one for the trimmed file and has both read the test sentences, the
training sentences (always scored by weights that did not see them), misspelled test sentences and commands
naming unusual foods in the app's ten languages. It also measures load time, memory and the time to read a
sentence on this machine, so close other work first. It writes only
[`training/results/BENCHMARK.md`](training/results/BENCHMARK.md), never `data/`. To try another
vocabulary without replacing the shipped one:

```bash
ROUTER_CHOOSE_VOCABULARY=1 ROUTER_TRIM_WORDS=10000 tiny-decision-model/training/train.sh --benchmark
```

## Add sentences

Real recorded transcripts stay out of the training data, as do the `training/eval/` sentences.

Add lines to `<tool>/<language>/<any name>.jsonl` and train again. A new language only needs a folder. Do
not copy sentences from `training/eval/` or the report's mistakes, or the scores stop meaning anything
(exact copies of test sentences are left out automatically; rewordings are not).

Write them as someone would say them aloud in that language, not as translations of the English ones, and
include many that must do nothing (`cant_determine/`). The test sentences in `eval/native.json` came from a
different model than the training sentences of those languages; keep it that way when adding either.

The "unseen batch" score holds out the highest `batch` number of each tool in each language, so it is only
comparable between runs that hold out the same batches.

## Publish the encoder

The app downloads the encoder file from Hugging Face
([`Jubinganga/musclog-voice-router`](https://huggingface.co/Jubinganga/musclog-voice-router)), pinned to one
commit and checked by checksum:

```bash
HF_TOKEN=... tiny-decision-model/training/publish.sh Jubinganga/musclog-voice-router
```

It creates the repository if needed, uploads the file and a model card, and writes the commit into
`data/voiceRouterModel.json`. Commit that file: builds that include it offer the download. `--dry-run` shows
what it would do and sends nothing. Publish again whenever training produces a different file: until then
`data/voiceRouterModel.json` names no repository, builds offer no download, and
`utils/voiceCommand/__tests__/routerData.test.ts` fails. Training that reproduces the published file keeps
its repository and commit.

## The converter fix

`multilingual-e5-small` is a `BertModel` with a SentencePiece tokenizer, and llama.cpp's b10256 converter
writes a WordPiece tokenizer for every `BertModel`. The file loads and runs, but reads text wrongly.
`training/convert.py` points the converter at its own SentencePiece code. Training stops unless the
converted file gives the original model's token ids and nearly the same embeddings, and the app checks one
reference sentence on the phone before using it.

## Using the weights elsewhere

Embed `"query: " + sentence` with the published GGUF and mean pooling, scale the vector to length one, then
`softmax(weights × vector + bias)`. The weights belong to that exact file: another conversion,
quantization or trimmed vocabulary needs its own training run.

## Licences

The code and data in this folder are under the repository's licence (GPL-3.0). The encoder is
`multilingual-e5-small` by Liang Wang and others, MIT licensed. The saved replies in `training/eval/` were
produced by Liquid AI's LFM2.5 models. Training downloads Hermit Dave's FrequencyWords lists (content CC
BY-SA 4.0) into the cache folder and only reads them to choose word pieces. The lists are not stored in
the repository or the encoder: `vocabulary.tsv` holds only ids and pieces of the encoder's own vocabulary.
