# Tiny decision model: Musclog's voice command router

When someone speaks a command in [Musclog](https://github.com/blopa/musclog-app), this picks what they
asked for: log a meal, search a food, start a workout, open the camera, ask the coach, or nothing at all.

It is not a language model. It is **one linear layer** (11 classes × 384 numbers) over the embeddings of
[`multilingual-e5-small`](https://huggingface.co/intfloat/multilingual-e5-small), run on the phone by
llama.cpp through llama.rn. A language model is only asked afterwards, for the details of the chosen action.

## Results

Tool choice only, on desktop llama.cpp b10256, against the saved replies of the on-device language models
Musclog ships, offered the same tools on the same sentences:

| Sentences and tools | Router right (wrong actions) | Language model right (wrong actions) |
| ------------------- | ---------------------------- | ------------------------------------ |
| 83, 3 tools         | 78 (4)                       | LFM2.5-VL-450M: 63 (16)              |
| 160, 5 tools        | 154 (6)                      | LFM2.5-1.2B: 124 (21)                |

With all ten tools it gets 231 of 249, and 95 of the 101 non-English ones although it was trained on
English only. The [full report](training/results/REPORT.md) lists every mistake and where the training
data confuses it.

**Limits:** the test sentences are few and typed, not real speech; the meal, day or food of a command is
not part of these numbers; nothing here was measured on a phone.

## Folders

| Path                            | Contents                                                                                                                        |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `<tool>/<language>/*.jsonl`     | training sentences, one `{"text", "tool", "batch"}` per line, written by GPT and Gemini; `cant_determine/` is trained as `none` |
| `merge-datasets.mjs`            | merges and de-duplicates the sentences of each tool into `<tool>/<language>.json` (not needed for training)                     |
| `training/`                     | the training, publishing and model conversion scripts                                                                           |
| `training/eval/`                | the test sentences (never trained on) and the language models' saved replies to them                                            |
| `training/results/REPORT.md`    | the report of the shipped weights                                                                                               |
| `../data/voiceRouterHead.json`  | the shipped weights, written by training                                                                                        |
| `../data/voiceRouterModel.json` | the encoder file the app downloads: where it is published, size and checksum                                                    |

## Train

Linux, with [`uv`](https://docs.astral.sh/uv/) and `curl`:

```bash
tiny-decision-model/training/train.sh --smoke   # a small sample, to check the setup
tiny-decision-model/training/train.sh           # everything
```

The first run downloads Python packages, the llama.cpp b10256 source and server, and the encoder, about
1.9 GB in `~/.cache/musclog-voice-router` (change with `ROUTER_WORK`). A full run takes a few minutes on a
laptop CPU. It can be stopped and started again: finished downloads and embeddings are kept, and only new
sentences are embedded.

It converts the encoder to GGUF, checks the result against the original model, embeds every sentence, fits
a logistic regression and writes the weights and the report. `--smoke` writes into the cache folder only.

| Variable         | Default                                        |
| ---------------- | ---------------------------------------------- |
| `ROUTER_DATA`    | this folder                                    |
| `ROUTER_WORK`    | `~/.cache/musclog-voice-router`                |
| `ROUTER_THREADS` | half the logical processors, at most 8         |
| `ROUTER_OUTTYPE` | `q8_0` (`f16` to compare)                      |
| `LLAMA_SERVER`   | the downloaded llama.cpp b10256 `llama-server` |

## Add sentences

Add lines to `<tool>/<language>/<any name>.jsonl` and train again. A new language only needs a folder. Do
not copy sentences from `training/eval/` or the report's mistakes, or the scores stop meaning anything
(exact copies of test sentences are left out automatically; rewordings are not).

The "unseen batch" score holds out each tool's highest `batch` number, so it is only comparable between
runs that hold out the same batches.

## Publish the encoder

The app downloads the encoder file from Hugging Face, pinned to one commit and checked by checksum:

```bash
HF_TOKEN=... tiny-decision-model/training/publish.sh <user>/<repository>
```

It creates the repository if needed, uploads the file and a model card, and writes the commit into
`data/voiceRouterModel.json`. Commit that file: builds that include it offer the download. `--dry-run` shows
what it would do and sends nothing. Publish again whenever training produces a different file.

## The converter fix

`multilingual-e5-small` is a `BertModel` with a SentencePiece tokenizer, and llama.cpp's b10256 converter
writes a WordPiece tokenizer for every `BertModel`. The file loads and runs, but reads text wrongly.
`training/convert.py` points the converter at its own SentencePiece code. Training stops unless the
converted file gives the original model's token ids and nearly the same embeddings, and the app checks one
reference sentence on the phone before using it.

## Using the weights elsewhere

Embed `"query: " + sentence` with the published GGUF and mean pooling, scale the vector to length one, then
`softmax(weights × vector + bias)`. The weights belong to that exact file: another conversion or
quantization needs its own training run.

## Licences

The code and data in this folder are under the repository's licence (GPL-3.0). The encoder is
`multilingual-e5-small` by Liang Wang and others, MIT licensed. The saved replies in `training/eval/` were
produced by Liquid AI's LFM2.5 models.
