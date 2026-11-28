# Voice command router

2026-11-29 00:12. Encoder `multilingual-e5-small-q8_0-trimmed.gguf` (53 MB) on llama.cpp (version: 10256 (6c8dcaa7a)), desktop CPU, no phone.

- Training sentences: 47579 (en 44140, tr 3439).
- Repeated rows: 892.
- Rows left out because they are test sentences: 42.
- Sentences filed under two tools, left out: 1: 'i drank a cup of kefir' (log_meal, search_food).
- Vocabulary trimmed to the app's languages: 67342 word pieces kept (`vocabulary.tsv`).
- Check: 1231 of 1249 sentences tokenize exactly as the original model; 18 use a word piece the trimmed vocabulary dropped, such as ["Don't let me forget to pick up laundry detergent.", "Do I need BCAAs if I'm already eating enough protein from food and maybe a shake?", 'ar protien brs actuly god for u or jst cndy', 'shold i do abs evry dy or tret thm lke othr muslces', 'do microwaved vegtables lose nutrients'].
- Check: cosine to the original model's embeddings: mean 0.9999, lowest 0.9998.

## Against the app's current models

Their saved replies (`eval/liquid-*.json`), with the router offered the same tools on the same sentences. The documented score also checks arguments; the router picks tools only, so compare it with the tool choice rows.

| Test | Who | Right | Wrong action | Missed |
|---|---|---|--:|--:|
| 83 sentences, 3 tools | LFM2.5-VL-450M, documented (tool and arguments) | 61 of 83 (73%) | 18 | 4 |
| | LFM2.5-VL-450M, tool choice | 63 of 83 (76%) | 16 | 4 |
| | **this router**, tool choice | 78 of 83 (94%) | 4 | 1 |
| 160 sentences, 5 tools | LFM2.5-1.2B, documented (tool and arguments) | 117 of 160 (73%) | 28 | 15 |
| | LFM2.5-1.2B, tool choice | 124 of 160 (78%) | 21 | 15 |
| | **this router**, tool choice | 154 of 160 (96%) | 6 | 0 |

### By tool, against LFM2.5-VL-450M (3 tools, tool choice)

| Wanted | Sentences | LFM2.5-VL-450M right | wrong | Router right | wrong |
|---|--:|--:|--:|--:|--:|
| copy_meal | 10 | 7 | 1 | 10 | 0 |
| log_weight | 10 | 10 | 0 | 10 | 0 |
| search_food | 11 | 9 | 0 | 10 | 0 |
| nothing | 52 | 37 | 15 | 48 | 4 |

### By tool, against LFM2.5-1.2B (5 tools, tool choice)

| Wanted | Sentences | LFM2.5-1.2B right | wrong | Router right | wrong |
|---|--:|--:|--:|--:|--:|
| add_note | 14 | 11 | 0 | 14 | 0 |
| copy_meal | 30 | 26 | 2 | 30 | 0 |
| log_meal | 16 | 9 | 7 | 13 | 3 |
| log_meal or search_food | 2 | 2 | 0 | 2 | 0 |
| log_weight | 18 | 13 | 0 | 18 | 0 |
| search_food | 19 | 11 | 3 | 19 | 0 |
| nothing | 61 | 52 | 9 | 58 | 3 |

## All tools

A command whose best score is under the threshold does nothing.

| Threshold | Sentences | Right | Wrong action | Missed |
|--:|---|---|--:|--:|
| 0.0 | all | 233 of 249 (94%) | 16 | 0 |
| 0.0 | English | 136 of 148 (92%) | 12 | 0 |
| 0.0 | other languages | 97 of 101 (96%) | 4 | 0 |
| 0.5 | all | 231 of 249 (93%) | 16 | 2 |
| 0.5 | English | 136 of 148 (92%) | 12 | 0 |
| 0.5 | other languages | 95 of 101 (94%) | 4 | 2 |
| 0.8 | all | 225 of 249 (90%) | 7 | 17 |
| 0.8 | English | 137 of 148 (93%) | 5 | 6 |
| 0.8 | other languages | 88 of 101 (87%) | 2 | 11 |

Mistakes at threshold 0:

| Said | Wanted | Sentence |
|---|---|---|
| go_to | ask_coach | Can you help me? |
| copy_meal | none | Don't repeat yesterday's breakfast |
| search_food | log_meal | Lunch was a bowl of pasta with tomato sauce |
| search_food | log_meal | Als ontbijt had ik yoghurt met muesli |
| log_weight | none | I lifted 100 kilos today |
| add_note | ask_coach or none | Did I write a note yesterday? |
| log_cardio | none | I cycled ten kilometres today. |
| search_food | log_meal | No almoço comi frango com batata |
| log_cardio | ask_coach | How far did I run yesterday? |
| open_camera | none | I took a photo of my lunch already. |
| log_cardio | none | I already logged a 5 km run. |
| open_camera | none | Can I use the camera to scan food? |
| log_cardio | none | I'm training for a 10 km race. |
| go_to | start_workout | Ouvre ma séance de dos. |
| go_to | start_workout | Rozpocznij mój trening pleców. |
| add_note | ask_coach | Did I write a note yesterday? |

## By language

`en` is the English part of the test sentences above; the other languages are `eval/native.json`.

| Language | Right | Wrong action | Missed |
|---|---|--:|--:|
| en | 136 of 148 (92%) | 12 | 0 |
| es | 61 of 67 (91%) | 6 | 0 |
| pt | 56 of 67 (84%) | 11 | 0 |
| nl | 58 of 67 (87%) | 9 | 0 |
| ru | 57 of 67 (85%) | 10 | 0 |
| de | 62 of 67 (93%) | 5 | 0 |
| fr | 59 of 67 (88%) | 7 | 1 |
| it | 62 of 67 (93%) | 5 | 0 |
| pl | 59 of 67 (88%) | 8 | 0 |
| tr | 58 of 67 (87%) | 6 | 3 |
| all but en | 532 of 603 (88%) | 67 | 4 |

Right, by the wanted tool:

| Wanted | es | pt | nl | ru | de | fr | it | pl | tr |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| add_note | 4/5 | 4/5 | 4/5 | 5/5 | 5/5 | 5/5 | 4/5 | 4/5 | 2/5 |
| ask_coach | 8/8 | 7/8 | 7/8 | 7/8 | 8/8 | 7/8 | 8/8 | 8/8 | 8/8 |
| copy_meal | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 |
| go_to | 6/6 | 5/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 5/6 |
| log_cardio | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 4/5 | 5/5 | 5/5 | 5/5 |
| log_meal | 6/6 | 3/6 | 5/6 | 5/6 | 6/6 | 6/6 | 6/6 | 5/6 | 4/6 |
| log_weight | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 4/5 |
| none | 5/10 | 5/10 | 4/10 | 4/10 | 5/10 | 5/10 | 6/10 | 4/10 | 9/10 |
| open_camera | 5/5 | 5/5 | 5/5 | 4/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 |
| search_food | 6/6 | 6/6 | 6/6 | 5/6 | 6/6 | 6/6 | 6/6 | 6/6 | 5/6 |
| start_workout | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 4/5 | 5/5 | 5/5 | 5/5 |

Mistakes:

| Language | Said | Wanted | Sentence |
|---|---|---|---|
| es | ask_coach | add_note | Anota que tengo que comprar proteína |
| es | copy_meal | none | no copies la cena de ayer |
| es | search_food | none | normalmente desayuno avena |
| es | go_to | none | ya apunté mi carrera de esta mañana |
| es | log_cardio | none | he nadado media hora |
| es | go_to | none | qué agujetas tengo |
| pt | search_food | log_meal | de manhã tomei vitamina de banana com aveia e leite |
| pt | search_food | log_meal | lanchei um sanduíche de queijo e um suco de laranja |
| pt | search_food | log_meal | comi cuscuz com ovo no café da manhã |
| pt | ask_coach | add_note | Anota que preciso comprar whey |
| pt | ask_coach | go_to | vai pras configurações |
| pt | search_food | ask_coach | me indica um lanche rico em proteína |
| pt | ask_coach | none | Oi, tudo bem? |
| pt | copy_meal | none | não repete o jantar de ontem |
| pt | go_to | none | já registrei minha caminhada |
| pt | log_cardio | none | joguei futebol por uma hora |
| pt | search_food | none | valeu, obrigado |
| nl | search_food | log_meal | bij het avondeten had ik pasta pesto en een salade |
| nl | ask_coach | add_note | zet in mijn notities dat ik meer water moet drinken |
| nl | search_food | ask_coach | wat kan ik eten voor het slapen |
| nl | ask_coach | none | Hoi, alles goed? |
| nl | copy_meal | none | herhaal het ontbijt van gisteren niet |
| nl | ask_coach | none | wat heb ik spierpijn |
| nl | go_to | none | top, bedankt |
| nl | search_food | none | ik ben dol op kaas |
| nl | start_workout | none | vandaag sla ik de training over |
| ru | open_camera | search_food | хочу записать яблоко на перекус |
| ru | add_note | log_meal | днём ела пельмени со сметаной |
| ru | log_weight | ask_coach | сколько калорий мне сегодня ещё можно |
| ru | add_note | open_camera | считай этикетку с составом |
| ru | ask_coach | none | Привет, как дела? |
| ru | copy_meal | none | не повторяй вчерашний ужин |
| ru | search_food | none | обычно я ем кашу на завтрак |
| ru | log_cardio | none | плавал полчаса |
| ru | ask_coach | none | ноги болят после вчерашнего |
| ru | search_food | none | люблю шоколад |
| de | start_workout | none | Hallo, wie geht's? |
| de | copy_meal | none | wiederhole das Abendessen von gestern nicht |
| de | start_workout | none | den Lauf habe ich schon eingetragen |
| de | search_food | none | ich liebe Schokolade |
| de | start_workout | none | heute fällt das Training aus |
| fr | none | ask_coach | pourquoi je ne perds pas de poids |
| fr | go_to | start_workout | Lance ma séance pectoraux |
| fr | search_food | log_cardio | j'ai marché une heure au parc |
| fr | start_workout | none | Salut, ça va ? |
| fr | copy_meal | none | ne répète pas le dîner d'hier |
| fr | search_food | none | d'habitude je mange des céréales |
| fr | search_food | none | j'ai fait une heure de natation |
| fr | search_food | none | j'adore le chocolat |
| it | ask_coach | add_note | Annota che devo ricomprare le proteine |
| it | ask_coach | none | Ciao, come va? |
| it | copy_meal | none | non ripetere la cena di ieri |
| it | ask_coach | none | di solito mangio i cereali |
| it | search_food | none | ho i muscoli indolenziti |
| pl | search_food | log_meal | na śniadanie zjadłam owsiankę z bananem i kawę z mlekiem |
| pl | ask_coach | add_note | zapisz, że źle spałem |
| pl | go_to | none | Cześć, co słychać? |
| pl | copy_meal | none | nie powtarzaj wczorajszej kolacji |
| pl | go_to | none | bieganie już zapisałem |
| pl | log_cardio | none | pływałem godzinę |
| pl | search_food | none | mam straszne zakwasy |
| pl | search_food | none | uwielbiam czekoladę |
| tr | go_to | search_food | menemen aratır mısın |
| tr | search_food | log_meal | sofrada karnıyarık, cacık ve bir parça börek vardı, akşam yemeği olarak gir |
| tr | search_food | log_meal | yatmadan önce bir avuç badem, bir kase lor ve biraz bal |
| tr | ask_coach | log_weight | vücut ağırlığım altmış dokuz virgül iki |
| tr | none | add_note | aklında bulunsun, sol bileğim biraz hassas |
| tr | none | add_note | bir not oluştur, kreatin bitti |
| tr | none | add_note | kenara yaz, antrenmandan sonra başım döndü |
| tr | open_camera | go_to | kilo grafiğime bakayım |
| tr | log_weight | none | kuzenim geçen ay on kilo vermiş |

## Unseen batch

Trained without the last batch of each tool, then tested on those 5414 sentences: **85.1%** right (en 83.1%, tr 92.8%).

| Wanted | Said | Count | Examples |
|---|---|--:|---|
| search_food | log_meal | 215 | Can you log a bowl of mac and cheese for lunch? / Could you add a cup of chicken and dumplings to dinner? / Log a peanut butter and jelly sandwich |
| ask_coach | add_note | 44 | What notes did I write about my shoulder last month? / Did I take any notes on my sleep this week? / What did I write in my notes after yesterday's leg session? |
| ask_coach | go_to | 40 | What does the progress screen show me? / Which screen shows my weekly review summary? / Where do I find my period tracking calendar? |
| add_note | log_weight | 30 | Write down that I weighed 82.4 kilos this morning. / Keep a memo that I weighed 181 pounds today. / Add a note mentioning I weighed 165 lbs before breakfast. |
| add_note | ask_coach | 30 | Make a note asking how much protein I need on rest days. / Write down a note: can I do cardio when my hamstrings are tight? / Write down a note asking the coach how much protein is left. |
| add_note | log_cardio | 28 | Remember to note that I ran 5 km in 30 minutes. / Remember to note that I ran 10 km in fifty minutes. / Jot down that I weighed 75 kg after a long run. |
| ask_coach | log_cardio | 22 | How far did I walk yesterday? / How many runs were longer than five kilometers this month? / How long did I walk on Sunday? |
| copy_meal | log_meal | 22 | Log the same chicken and rice lunch I had before. / Duplicate the cottage cheese and crackers snack I ate before. / Log my apple and peanut butter snack from earlier as my evening snack. |
| start_workout | ask_coach | 22 | Can I do Glutes now? / Could you fire up Calves? / Could you kick off Hypertrophy? |
| none | log_meal | 21 | My usual post-workout meal contains chicken and potatoes. / Most evenings I have roughly 150 grams of rice with dinner. / Two slices of wholegrain bread are normally part of my breakfast. |
