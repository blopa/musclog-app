# Voice command router

2026-11-29 00:44. Encoder `multilingual-e5-small-q8_0-trimmed.gguf` (53 MB) on llama.cpp (version: 10256 (6c8dcaa7a)), desktop CPU, no phone.

- Training sentences: 59367 (de 1688, en 44140, es 1680, fr 1691, nl 1682, pl 1686, pt 1675, ru 1686, tr 3439).
- Repeated rows: 899.
- Rows left out because they are test sentences: 42.
- Sentences filed under two tools, left out: 1: 'i drank a cup of kefir' (log_meal, search_food).
- Vocabulary trimmed to the app's languages: 67342 word pieces kept (`vocabulary.tsv`).
- Check: 4669 of 4749 sentences tokenize exactly as the original model; 80 use a word piece the trimmed vocabulary dropped, such as ['Notiz: Rückruf vom Versicherungsmenschen abwarten', 'Sind Eiweißshakes nach dem Sport wirklich nötig', 'Ändere mein Passwort für den Google-Account', "Don't let me forget to pick up laundry detergent.", "Do I need BCAAs if I'm already eating enough protein from food and maybe a shake?"].
- Check: cosine to the original model's embeddings: mean 0.9999, lowest 0.9998.

## Against the app's current models

Their saved replies (`eval/liquid-*.json`), with the router offered the same tools on the same sentences. The documented score also checks arguments; the router picks tools only, so compare it with the tool choice rows.

| Test | Who | Right | Wrong action | Missed |
|---|---|---|--:|--:|
| 83 sentences, 3 tools | LFM2.5-VL-450M, documented (tool and arguments) | 61 of 83 (73%) | 18 | 4 |
| | LFM2.5-VL-450M, tool choice | 63 of 83 (76%) | 16 | 4 |
| | **this router**, tool choice | 77 of 83 (93%) | 4 | 2 |
| 160 sentences, 5 tools | LFM2.5-1.2B, documented (tool and arguments) | 117 of 160 (73%) | 28 | 15 |
| | LFM2.5-1.2B, tool choice | 124 of 160 (78%) | 21 | 15 |
| | **this router**, tool choice | 153 of 160 (96%) | 6 | 1 |

### By tool, against LFM2.5-VL-450M (3 tools, tool choice)

| Wanted | Sentences | LFM2.5-VL-450M right | wrong | Router right | wrong |
|---|--:|--:|--:|--:|--:|
| copy_meal | 10 | 7 | 1 | 9 | 0 |
| log_weight | 10 | 10 | 0 | 10 | 0 |
| search_food | 11 | 9 | 0 | 10 | 0 |
| nothing | 52 | 37 | 15 | 48 | 4 |

### By tool, against LFM2.5-1.2B (5 tools, tool choice)

| Wanted | Sentences | LFM2.5-1.2B right | wrong | Router right | wrong |
|---|--:|--:|--:|--:|--:|
| add_note | 14 | 11 | 0 | 14 | 0 |
| copy_meal | 30 | 26 | 2 | 29 | 0 |
| log_meal | 16 | 9 | 7 | 13 | 3 |
| log_meal or search_food | 2 | 2 | 0 | 2 | 0 |
| log_weight | 18 | 13 | 0 | 18 | 0 |
| search_food | 19 | 11 | 3 | 19 | 0 |
| nothing | 61 | 52 | 9 | 58 | 3 |

## All tools

A command whose best score is under the threshold does nothing.

| Threshold | Sentences | Right | Wrong action | Missed |
|--:|---|---|--:|--:|
| 0.0 | all | 232 of 249 (93%) | 15 | 2 |
| 0.0 | English | 135 of 148 (91%) | 13 | 0 |
| 0.0 | other languages | 97 of 101 (96%) | 2 | 2 |
| 0.5 | all | 231 of 249 (93%) | 14 | 4 |
| 0.5 | English | 134 of 148 (91%) | 12 | 2 |
| 0.5 | other languages | 97 of 101 (96%) | 2 | 2 |
| 0.8 | all | 221 of 249 (89%) | 6 | 22 |
| 0.8 | English | 134 of 148 (91%) | 6 | 8 |
| 0.8 | other languages | 87 of 101 (86%) | 0 | 14 |

Mistakes at threshold 0:

| Said | Wanted | Sentence |
|---|---|---|
| go_to | ask_coach | Can you help me? |
| copy_meal | none | Don't repeat yesterday's breakfast |
| none | copy_meal | Mismo almuerzo que el lunes |
| search_food | log_meal | Lunch was a bowl of pasta with tomato sauce |
| search_food | log_meal | Als ontbijt had ik yoghurt met muesli |
| log_weight | none | I lifted 100 kilos today |
| add_note | ask_coach or none | Did I write a note yesterday? |
| log_cardio | none | I cycled ten kilometres today. |
| search_food | log_meal | No almoço comi frango com batata |
| log_cardio | ask_coach | How far did I run yesterday? |
| open_camera | none | I took a photo of my lunch already. |
| start_workout | none | I might start training tomorrow. |
| log_cardio | none | I already logged a 5 km run. |
| open_camera | none | Can I use the camera to scan food? |
| log_cardio | none | I'm training for a 10 km race. |
| none | log_cardio | J’ai marché pendant vingt minutes. |
| add_note | ask_coach | Did I write a note yesterday? |

## By language

`en` is the English part of the test sentences above; the other languages are `eval/native.json`.

| Language | Right | Wrong action | Missed |
|---|---|--:|--:|
| en | 135 of 148 (91%) | 13 | 0 |
| es | 61 of 67 (91%) | 6 | 0 |
| pt | 60 of 67 (90%) | 7 | 0 |
| nl | 58 of 67 (87%) | 7 | 2 |
| ru | 61 of 67 (91%) | 6 | 0 |
| de | 62 of 67 (93%) | 3 | 2 |
| fr | 62 of 67 (93%) | 3 | 2 |
| it | 66 of 67 (99%) | 1 | 0 |
| pl | 61 of 67 (91%) | 4 | 2 |
| tr | 60 of 67 (90%) | 5 | 2 |
| all but en | 551 of 603 (91%) | 42 | 10 |

Right, by the wanted tool:

| Wanted | es | pt | nl | ru | de | fr | it | pl | tr |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| add_note | 5/5 | 5/5 | 5/5 | 5/5 | 4/5 | 5/5 | 5/5 | 5/5 | 2/5 |
| ask_coach | 6/8 | 6/8 | 7/8 | 7/8 | 6/8 | 7/8 | 8/8 | 5/8 | 8/8 |
| copy_meal | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 |
| go_to | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 5/6 |
| log_cardio | 5/5 | 5/5 | 4/5 | 5/5 | 5/5 | 4/5 | 5/5 | 5/5 | 5/5 |
| log_meal | 6/6 | 4/6 | 5/6 | 5/6 | 6/6 | 6/6 | 6/6 | 6/6 | 4/6 |
| log_weight | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 |
| none | 6/10 | 7/10 | 5/10 | 7/10 | 8/10 | 8/10 | 9/10 | 7/10 | 10/10 |
| open_camera | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 4/5 | 5/5 | 5/5 | 5/5 |
| search_food | 6/6 | 6/6 | 5/6 | 5/6 | 6/6 | 6/6 | 6/6 | 6/6 | 5/6 |
| start_workout | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 |

Mistakes:

| Language | Said | Wanted | Sentence |
|---|---|---|---|
| es | log_weight | ask_coach | cuántas calorías me quedan hoy |
| es | add_note | ask_coach | ¿Me recomiendas descansar mañana? |
| es | copy_meal | none | no copies la cena de ayer |
| es | search_food | none | normalmente desayuno avena |
| es | log_cardio | none | he nadado media hora |
| es | ask_coach | none | qué agujetas tengo |
| pt | search_food | log_meal | lanchei um sanduíche de queijo e um suco de laranja |
| pt | search_food | log_meal | comi cuscuz com ovo no café da manhã |
| pt | log_weight | ask_coach | quantas calorias ainda posso comer hoje |
| pt | search_food | ask_coach | me indica um lanche rico em proteína |
| pt | ask_coach | none | Oi, tudo bem? |
| pt | copy_meal | none | não repete o jantar de ontem |
| pt | log_cardio | none | joguei futebol por uma hora |
| nl | none | search_food | ik heb net een peer gegeten |
| nl | search_food | log_meal | bij het avondeten had ik pasta pesto en een salade |
| nl | log_weight | ask_coach | hoeveel calorieën heb ik nog over vandaag |
| nl | none | log_cardio | Ik heb vijf kilometer hardgelopen |
| nl | copy_meal | none | herhaal het ontbijt van gisteren niet |
| nl | ask_coach | none | wat heb ik spierpijn |
| nl | go_to | none | top, bedankt |
| nl | search_food | none | ik ben dol op kaas |
| nl | start_workout | none | vandaag sla ik de training over |
| ru | open_camera | search_food | хочу записать яблоко на перекус |
| ru | search_food | log_meal | днём ела пельмени со сметаной |
| ru | log_weight | ask_coach | сколько калорий мне сегодня ещё можно |
| ru | copy_meal | none | не повторяй вчерашний ужин |
| ru | log_cardio | none | плавал полчаса |
| ru | search_food | none | люблю шоколад |
| de | none | add_note | merk dir, dass ich morgen früh trainiere |
| de | none | ask_coach | ist es okay jeden Tag zu trainieren |
| de | log_weight | ask_coach | wie viele Kalorien habe ich heute noch übrig |
| de | copy_meal | none | wiederhole das Abendessen von gestern nicht |
| de | search_food | none | ich liebe Schokolade |
| fr | none | ask_coach | pourquoi je ne perds pas de poids |
| fr | none | log_cardio | j'ai marché une heure au parc |
| fr | ask_coach | open_camera | lis le tableau nutritionnel |
| fr | copy_meal | none | ne répète pas le dîner d'hier |
| fr | search_food | none | j'adore le chocolat |
| it | copy_meal | none | non ripetere la cena di ieri |
| pl | none | ask_coach | czy mogę trenować codziennie |
| pl | none | ask_coach | dlaczego nie chudnę |
| pl | log_weight | ask_coach | ile kalorii mi jeszcze zostało na dziś |
| pl | copy_meal | none | nie powtarzaj wczorajszej kolacji |
| pl | log_cardio | none | pływałem godzinę |
| pl | search_food | none | mam straszne zakwasy |
| tr | go_to | search_food | menemen aratır mısın |
| tr | search_food | log_meal | sofrada karnıyarık, cacık ve bir parça börek vardı, akşam yemeği olarak gir |
| tr | search_food | log_meal | yatmadan önce bir avuç badem, bir kase lor ve biraz bal |
| tr | none | add_note | aklında bulunsun, sol bileğim biraz hassas |
| tr | search_food | add_note | bir not oluştur, kreatin bitti |
| tr | none | add_note | kenara yaz, antrenmandan sonra başım döndü |
| tr | open_camera | go_to | kilo grafiğime bakayım |

## Unseen batch

Trained without the last batch of each tool, then tested on those 9321 sentences: **88.2%** right (de 94.1%, en 82.5%, es 92.0%, fr 93.4%, nl 91.8%, pl 93.5%, pt 90.4%, ru 94.1%, tr 93.9%).

| Wanted | Said | Count | Examples |
|---|---|--:|---|
| search_food | log_meal | 215 | Can you log a bowl of mac and cheese for lunch? / Could you add a cup of chicken and dumplings to dinner? / Log a peanut butter and jelly sandwich |
| ask_coach | add_note | 50 | Was empfiehlst du für einen Anfänger mit Rückenproblemen / Warum ist mein Kniegelenk beim Treppensteigen laut / What notes did I write about my shoulder last month? |
| ask_coach | go_to | 41 | What does the progress screen show me? / Which screen shows my weekly review summary? / Where do I find my period tracking calendar? |
| none | add_note | 41 | Notier das bloß nicht, das will ich vergessen / Danke, ich will die Notizen heute nicht offen haben / Ich frag mich, ob Hunde Kreatin bekommen dürfen |
| add_note | ask_coach | 37 | Notiere mir, wie viel Tee ich mir für morgen zurechtlegen soll / Halt fest, ich will nächsten Monat zehn Kilo Trainingsgewicht mehr schaffen / Make a note asking how much protein I need on rest days. |
| add_note | none | 34 | Schreib auf, meine Frau hat Ostern vorgeschlagen / Merke, der Trainer will die Pläne bis Sonntag / Note that I weighed 150 pounds after my workout. |
| add_note | log_weight | 32 | Write down that I weighed 82.4 kilos this morning. / Keep a memo that I weighed 181 pounds today. / Add a note mentioning I weighed 165 lbs before breakfast. |
| add_note | log_cardio | 30 | Remember to note that I ran 5 km in 30 minutes. / Remember to note that I ran 10 km in fifty minutes. / Jot down that I weighed 75 kg after a long run. |
| none | search_food | 29 | Na, was machst du so? / Don't add another banana to my breakfast. / That protein shake was just an example, not an entry. |
| go_to | none | 29 | Fortschritt, ich will sehen, wie ich stehe / Notizen aufmachen, ich will was lesen / Open the coach, just taking you there. |
