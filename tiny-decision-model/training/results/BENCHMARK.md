# Voice router: full against trimmed encoder

2026-11-28 21:03. llama.cpp (version: 10256 (6c8dcaa7a)), desktop CPU, no phone. Full `multilingual-e5-small-q8_0.gguf` (132 MB) against `multilingual-e5-small-q8_0-trimmed.gguf` (53 MB, 67342 word pieces), which is the file `data/voiceRouterModel.json` names. Each has weights trained on its own embeddings of 44140 sentences. Written by `train.sh --benchmark`.

## Accuracy

| Sentences | Count | Full right | Trimmed right | Only full right | Only trimmed right | Difference, points (95%) |
| --- | --: | --: | --: | --: | --: | --- |
| Test sentences (never trained on) | 249 | 92.77% (231) | 93.17% (232) | 1 | 2 | +0.40 (-0.96 to +1.76) |
| Test sentences, English | 148 | 91.89% (136) | 91.89% (136) | 1 | 1 | +0.00 (-1.87 to +1.87) |
| Test sentences, other languages | 101 | 94.06% (95) | 95.05% (96) | 0 | 1 | +0.99 (-0.94 to +2.92) |
| Training sentences, 5 splits, each scored unseen | 44140 | 96.09% (42412) | 96.08% (42411) | 81 | 80 | -0.00 (-0.06 to +0.05) |
| Each tool's last batch, held out | 4268 | 83.06% (3545) | 83.15% (3549) | 14 | 18 | +0.09 (-0.17 to +0.35) |
| Misspelled test sentences | 4260 | 85.94% (3661) | 85.89% (3659) | 22 | 20 | -0.05 (-0.35 to +0.25) |
| Unusual food names, ten languages | 1380 | 93.33% (1288) | 93.19% (1286) | 7 | 5 | -0.14 (-0.64 to +0.35) |

## Sentences that need a removed word piece

Only these can read differently. Needing one: 837 of 44140 training sentences (1.9%), 0 of 249 test sentences (0.0%), 260 of 4260 misspelled sentences (6.1%), 60 of 1380 food name sentences (4.3%).

| Sentences | Count | Full right | Trimmed right | Only full right | Only trimmed right | Difference, points (95%) |
| --- | --: | --: | --: | --: | --: | --- |
| Training sentences | 837 | 95.58% (800) | 94.74% (793) | 11 | 4 | -0.84 (-1.74 to +0.07) |
| Misspelled sentences | 260 | 83.08% (216) | 85.77% (223) | 4 | 11 | +2.69 (-0.21 to +5.59) |
| Food name sentences | 60 | 93.33% (56) | 85.00% (51) | 5 | 0 | -8.33 (-15.33 to -1.34) |
| All three | 1157 | 92.65% (1072) | 92.22% (1067) | 20 | 15 | -0.43 (-1.43 to +0.57) |

The food names that need one: Gochujang (30 sentences), Okonomiyaki (30 sentences). Sentences that share a name are not independent, so the interval is too narrow for them.

Right with the full encoder and wrong with the trimmed one:

| Sentence | Wanted | Full (share) | Trimmed said (share) |
| --- | --- | --: | --- |
| Procure Okonomiyaki | search_food | 0.43 | none (0.40) |
| Найди Okonomiyaki | search_food | 0.57 | go_to (0.58) |
| Cherche Okonomiyaki | search_food | 0.56 | go_to (0.49) |
| Cerca Okonomiyaki | search_food | 0.55 | go_to (0.65) |
| Okonomiyaki kas yapmak için iyi mi? | ask_coach | 0.57 | none (0.56) |

## Same pieces, same numbers

Read one at a time, 4452 of 4452 sentences whose pieces were all kept gave bit-identical vectors.
Cosine between the two for training sentences that need a removed piece: median 0.9894, lowest 0.9203.
Cosine between the two for misspelled sentences that need a removed piece: median 0.9881, lowest 0.8805.
Cosine between the two for food name sentences that need a removed piece: median 0.9866, lowest 0.9457.

## Test sentences routed differently

| Sentence | Wanted | Full (share) | Trimmed (share) |
| --- | --- | --- | --- |
| I might start training tomorrow. | none | none (0.53) | start_workout (0.54) |
| I'm training for a 10 km race. | none | log_cardio (0.49) | none (0.47) |
| Начни мою тренировку ног. | start_workout | go_to (0.51) | start_workout (0.50) |

## Unusual food names by language

| Sentences | Count | Full right | Trimmed right | Only full right | Only trimmed right | Difference, points (95%) |
| --- | --: | --: | --: | --: | --: | --- |
| en | 138 | 99.28% (137) | 98.55% (136) | 1 | 0 | -0.72 (-2.14 to +0.69) |
| es | 138 | 98.55% (136) | 97.83% (135) | 1 | 0 | -0.72 (-2.14 to +0.69) |
| pt | 138 | 92.03% (127) | 92.75% (128) | 1 | 2 | +0.72 (-1.73 to +3.18) |
| nl | 138 | 98.55% (136) | 98.55% (136) | 0 | 0 | +0.00 (+0.00 to +0.00) |
| ru | 138 | 93.48% (129) | 93.48% (129) | 1 | 1 | +0.00 (-2.01 to +2.01) |
| de | 138 | 98.55% (136) | 98.55% (136) | 0 | 0 | +0.00 (+0.00 to +0.00) |
| fr | 138 | 97.83% (135) | 97.10% (134) | 1 | 0 | -0.72 (-2.14 to +0.69) |
| it | 138 | 97.10% (134) | 96.38% (133) | 1 | 0 | -0.72 (-2.14 to +0.69) |
| pl | 138 | 97.83% (135) | 98.55% (136) | 0 | 1 | +0.72 (-0.69 to +2.14) |
| tr | 138 | 60.14% (83) | 60.14% (83) | 1 | 1 | +0.00 (-2.01 to +2.01) |

## Speed and memory

Desktop llama-server, 4 threads, 12 alternating rounds, memory after the sentences. The machine's load average was 26.2 before and 13.6 after (it has 16 logical processors); other work changes the absolute times.

| Setup | Encoder | Start to ready, median | One sentence, median | 95th percentile | Memory | Without mapped files |
| --- | --- | --: | --: | --: | --: | --: |
| Mapped file (llama.cpp's default) | full | 1094 ms | 4.0 ms | 6.8 ms | 309 MB | 166 MB |
| Mapped file (llama.cpp's default) | trimmed | 231 ms | 4.2 ms | 6.5 ms | 110 MB | 42 MB |
| Read into memory (`--no-mmap`) | full | 1137 ms | 4.3 ms | 8.9 ms | 307 MB | 291 MB |
| Read into memory (`--no-mmap`) | trimmed | 243 ms | 4.1 ms | 6.1 ms | 110 MB | 93 MB |

## Not covered

- No phone, and no real speech recognition output.
- The misspellings are generated; the food name sentences were written for this benchmark and no native speaker checked them.
- Many training sentences resemble each other, so their scores flatter both. The comparison stays fair.
