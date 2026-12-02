# Voice command router

2026-12-01 16:10. Encoder `multilingual-e5-small-q8_0-trimmed.gguf` (53 MB) on llama.cpp (version: 10256 (6c8dcaa7a)), desktop CPU, no phone.

- Training sentences: 70254 (de 1958, en 52868, es 1950, fr 1961, nl 1951, pl 1956, pt 1945, ru 1956, tr 3709).
- Repeated rows: 903.
- Rows left out because they are test sentences: 43.
- Sentences filed under two tools, left out: 1: 'i drank a cup of kefir' (log_meal, search_food).
- Vocabulary trimmed to the app's languages: 67342 word pieces kept (`vocabulary.tsv`).
- Check: 4712 of 4773 sentences tokenize exactly as the original model; 61 use a word piece the trimmed vocabulary dropped, such as ['Notiz: Rückruf vom Versicherungsmenschen abwarten', 'Sind Eiweißshakes nach dem Sport wirklich nötig', 'Ändere mein Passwort für den Google-Account', 'Note that my motivation was totally tanked this afternoon.', 'explian the difrence betwen why islate and why concntrate'].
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
| 0.0 | all | 257 of 273 (94%) | 15 | 1 |
| 0.0 | English | 159 of 172 (92%) | 13 | 0 |
| 0.0 | other languages | 98 of 101 (97%) | 2 | 1 |
| 0.5 | all | 254 of 273 (93%) | 15 | 4 |
| 0.5 | English | 156 of 172 (91%) | 13 | 3 |
| 0.5 | other languages | 98 of 101 (97%) | 2 | 1 |
| 0.8 | all | 241 of 273 (88%) | 6 | 26 |
| 0.8 | English | 155 of 172 (90%) | 6 | 11 |
| 0.8 | other languages | 86 of 101 (85%) | 0 | 15 |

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
| add_note | ask_coach | Did I write a note yesterday? |
| log_body_fat | ask_coach | What does body fat percentage mean? |

## By language

`en` is the English part of the test sentences above; the other languages are `eval/native.json`.

| Language | Right | Wrong action | Missed |
|---|---|--:|--:|
| en | 159 of 172 (92%) | 13 | 0 |
| es | 66 of 72 (92%) | 6 | 0 |
| pt | 65 of 72 (90%) | 7 | 0 |
| nl | 62 of 72 (86%) | 7 | 3 |
| ru | 65 of 72 (90%) | 7 | 0 |
| de | 69 of 72 (96%) | 3 | 0 |
| fr | 66 of 72 (92%) | 3 | 3 |
| it | 70 of 72 (97%) | 2 | 0 |
| pl | 65 of 72 (90%) | 5 | 2 |
| tr | 64 of 72 (89%) | 7 | 1 |
| all but en | 592 of 648 (91%) | 47 | 9 |

Right, by the wanted tool:

| Wanted | es | pt | nl | ru | de | fr | it | pl | tr |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| add_note | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 3/5 |
| ask_coach | 6/8 | 6/8 | 7/8 | 7/8 | 7/8 | 7/8 | 8/8 | 5/8 | 8/8 |
| copy_meal | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 |
| go_to | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 6/6 | 5/6 |
| log_cardio | 5/5 | 5/5 | 4/5 | 5/5 | 5/5 | 4/5 | 4/5 | 5/5 | 5/5 |
| log_meal | 6/6 | 4/6 | 4/6 | 5/6 | 6/6 | 6/6 | 6/6 | 6/6 | 4/6 |
| log_measurement | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 |
| log_weight | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 | 4/5 |
| none | 6/10 | 7/10 | 5/10 | 7/10 | 8/10 | 8/10 | 9/10 | 6/10 | 9/10 |
| open_camera | 5/5 | 5/5 | 5/5 | 4/5 | 5/5 | 4/5 | 5/5 | 5/5 | 5/5 |
| search_food | 6/6 | 6/6 | 5/6 | 5/6 | 6/6 | 5/6 | 6/6 | 6/6 | 5/6 |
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
| nl | none | log_meal | vanmiddag een broodje gezond en een appel gegeten |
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
| ru | add_note | open_camera | считай этикетку с составом |
| ru | copy_meal | none | не повторяй вчерашний ужин |
| ru | log_cardio | none | плавал полчаса |
| ru | search_food | none | люблю шоколад |
| de | log_weight | ask_coach | wie viele Kalorien habe ich heute noch übrig |
| de | copy_meal | none | wiederhole das Abendessen von gestern nicht |
| de | search_food | none | ich liebe Schokolade |
| fr | none | search_food | je veux ajouter une barre protéinée en collation |
| fr | none | ask_coach | pourquoi je ne perds pas de poids |
| fr | none | log_cardio | j'ai marché une heure au parc |
| fr | ask_coach | open_camera | lis le tableau nutritionnel |
| fr | copy_meal | none | ne répète pas le dîner d'hier |
| fr | search_food | none | j'adore le chocolat |
| it | log_measurement | log_cardio | mezz'ora di corsetta stamattina |
| it | copy_meal | none | non ripetere la cena di ieri |
| pl | none | ask_coach | czy mogę trenować codziennie |
| pl | none | ask_coach | dlaczego nie chudnę |
| pl | log_weight | ask_coach | ile kalorii mi jeszcze zostało na dziś |
| pl | go_to | none | Cześć, co słychać? |
| pl | copy_meal | none | nie powtarzaj wczorajszej kolacji |
| pl | log_cardio | none | pływałem godzinę |
| pl | search_food | none | mam straszne zakwasy |
| tr | go_to | search_food | menemen aratır mısın |
| tr | search_food | log_meal | sofrada karnıyarık, cacık ve bir parça börek vardı, akşam yemeği olarak gir |
| tr | search_food | log_meal | yatmadan önce bir avuç badem, bir kase lor ve biraz bal |
| tr | log_measurement | log_weight | vücut ağırlığım altmış dokuz virgül iki |
| tr | search_food | add_note | bir not oluştur, kreatin bitti |
| tr | none | add_note | kenara yaz, antrenmandan sonra başım döndü |
| tr | open_camera | go_to | kilo grafiğime bakayım |
| tr | ask_coach | none | akşamları genelde hafif atıştırırım |

## Unseen batch

Trained without the last batch of each tool, then tested on those 10613 sentences: **88.9%** right (de 93.4%, en 85.6%, es 91.2%, fr 92.7%, nl 92.0%, pl 93.8%, pt 86.5%, ru 93.0%, tr 92.4%).

| Wanted | Said | Count | Examples |
|---|---|--:|---|
| search_food | log_meal | 218 | Can you log a bowl of mac and cheese for lunch? / Could you add a cup of chicken and dumplings to dinner? / Log a peanut butter and jelly sandwich |
| log_measurement | none | 56 | Die Wampe ist echt schon kleiner geworden, jetzt bei 86,5. / Die Wadln sind heute bei 38 Zentimetern, hab ich eben nachgemessen. / Seit Anfang des Monats ist die Hüfte von 99 auf 96 Zentimeter runtergegangen, das freut mich echt. |
| ask_coach | add_note | 51 | Was empfiehlst du für einen Anfänger mit Rückenproblemen / Warum ist mein Kniegelenk beim Treppensteigen laut / Brauche ich Pausentage, wenn ich jeden Tag ein bisschen trainiere |
| none | add_note | 43 | Buch mir einen Termin beim Physio / Notier das bloß nicht, das will ich vergessen / Danke, ich will die Notizen heute nicht offen haben |
| ask_coach | go_to | 39 | What does the progress screen show me? / Which screen shows my weekly review summary? / Where do I find my period tracking calendar? |
| add_note | ask_coach | 36 | Notiere mir, wie viel Tee ich mir für morgen zurechtlegen soll / Halt fest, ich will nächsten Monat zehn Kilo Trainingsgewicht mehr schaffen / Make a note asking how much protein I need on rest days. |
| add_note | log_weight | 34 | Write down that I weighed 82.4 kilos this morning. / Keep a memo that I weighed 181 pounds today. / Add a note mentioning I weighed 165 lbs before breakfast. |
| add_note | none | 33 | Schreib auf, meine Frau hat Ostern vorgeschlagen / Write this in my diary: I enjoyed eating pizza without worrying about calories. / Make an entry about the discomfort I experienced while doing overhead presses. |
| add_note | log_cardio | 31 | Remember to note that I ran 5 km in 30 minutes. / Remember to note that I ran 10 km in fifty minutes. / Jot down that I weighed 75 kg after a long run. |
| log_measurement | log_weight | 31 | Anoche la barriga marcaba 86,5 y esta mañana 85, va mejorando. / Muslo hoy 58,5, por favor guárdalo. / Hier soir le bide était à 86,5, ce matin à 85, ça avance. |
