# Workout voice head

Server version: 10256 (6c8dcaa7a); 6380 training and 600 test sentences; confidence threshold 0.65 (predictions below threshold fall back to `none`); overall test accuracy 0.907.

Training sentences per class: log_set 1398, skip_set 990, next_exercise 997, rest_timer 992, session_note 997, none 1006

## Per-class, per-language precision/recall (threshold 0.65)

| Language | log_set | skip_set | next_exercise | rest_timer | session_note | none | accuracy | support |
|---|---|---|---|---|---|---|--:|--:|
| de | 0.90/0.90 | 1.00/0.80 | 0.90/0.90 | 1.00/1.00 | 1.00/1.00 | 0.75/0.90 | 0.917 | 60 |
| en | 1.00/1.00 | 1.00/1.00 | 1.00/1.00 | 1.00/1.00 | 1.00/0.90 | 0.91/1.00 | 0.983 | 60 |
| es | 1.00/1.00 | 0.90/0.90 | 1.00/1.00 | 1.00/1.00 | 1.00/1.00 | 0.90/0.90 | 0.967 | 60 |
| fr | 1.00/1.00 | 0.80/0.80 | 1.00/0.90 | 1.00/0.80 | 1.00/1.00 | 0.62/0.80 | 0.883 | 60 |
| it | 0.90/0.90 | 1.00/1.00 | 0.90/0.90 | 0.89/0.80 | 1.00/1.00 | 0.64/0.70 | 0.883 | 60 |
| nl | 1.00/1.00 | 1.00/1.00 | 1.00/1.00 | 1.00/1.00 | 1.00/0.80 | 0.83/1.00 | 0.967 | 60 |
| pl | 1.00/1.00 | 1.00/0.80 | 1.00/1.00 | 1.00/0.80 | 1.00/0.60 | 0.56/1.00 | 0.867 | 60 |
| pt | 1.00/1.00 | 1.00/1.00 | 0.91/1.00 | 0.91/1.00 | 1.00/0.90 | 0.89/0.80 | 0.950 | 60 |
| ru | 1.00/1.00 | 0.90/0.90 | 1.00/0.80 | 1.00/0.80 | 0.86/0.60 | 0.47/0.80 | 0.817 | 60 |
| tr | 1.00/0.90 | 1.00/0.80 | 0.89/0.80 | 1.00/0.80 | 1.00/0.70 | 0.53/1.00 | 0.833 | 60 |

## Overall per-class metrics (threshold 0.65)

| Class | Precision | Recall | F1 | Support |
|---|--:|--:|--:|--:|
| log_set | 0.980 | 0.970 | 0.975 | 100 |
| skip_set | 0.957 | 0.900 | 0.928 | 100 |
| next_exercise | 0.959 | 0.930 | 0.944 | 100 |
| rest_timer | 0.978 | 0.900 | 0.938 | 100 |
| session_note | 0.988 | 0.850 | 0.914 | 100 |
| none | 0.674 | 0.890 | 0.767 | 100 |

## Confusion matrix (gold rows x predicted columns, threshold 0.65)

| Gold \ Pred | log_set | skip_set | next_exercise | rest_timer | session_note | none |
|---|--:|--:|--:|--:|--:|--:|
| log_set | 97 | 0 | 0 | 0 | 0 | 3 |
| skip_set | 0 | 90 | 1 | 0 | 0 | 9 |
| next_exercise | 0 | 0 | 93 | 0 | 0 | 7 |
| rest_timer | 0 | 0 | 0 | 90 | 0 | 10 |
| session_note | 0 | 0 | 1 | 0 | 85 | 14 |
| none | 2 | 4 | 2 | 2 | 1 | 89 |
