import { MAX_NOTE_LENGTH } from '@/utils/noteText';
import { weightUnitOfWord } from '@/utils/voiceCommand/spokenWeight';
import {
  parseLogSet,
  parseRestTimer,
  parseSessionNote,
  resolveWorkoutVoiceCommand,
} from '@/utils/workoutVoice/spokenWorkout';

describe('weightUnitOfWord', () => {
  it('recognizes kg and lb prefixes and keeps German Pfund as null', () => {
    expect(weightUnitOfWord('kg')).toBe('kg');
    expect(weightUnitOfWord('Kilos')).toBe('kg');
    expect(weightUnitOfWord('lbs')).toBe('lb');
    expect(weightUnitOfWord('pounds')).toBe('lb');
    expect(weightUnitOfWord('pfund')).toBeNull();
    expect(weightUnitOfWord('kilometers')).toBeNull();
  });
});

describe('parseLogSet', () => {
  it.each([
    [
      'en',
      '12 reps at 86 kg, 3 in reserve',
      { reps: 12, weight: { value: 86, unit: 'kg' }, rir: 3 },
    ],
    ['de', '10 Wdh mit 80 kg, 2 im Tank', { reps: 10, weight: { value: 80, unit: 'kg' }, rir: 2 }],
    [
      'es',
      '8 repes con 100 kilos, 1 en reserva',
      { reps: 8, weight: { value: 100, unit: 'kg' }, rir: 1 },
    ],
    ['fr', '10 fois à 75 kg, 2 de marge', { reps: 10, weight: { value: 75, unit: 'kg' }, rir: 2 }],
    [
      'it',
      '12 ripetizioni con 60 chilo, 3 in riserva',
      { reps: 12, weight: { value: 60, unit: 'kg' }, rir: 3 },
    ],
    [
      'nl',
      '10 herhalingen met 70 kilo, 2 over',
      { reps: 10, weight: { value: 70, unit: 'kg' }, rir: 2 },
    ],
    [
      'pl',
      '10 powtórzeń 90 kg, 2 w zapasie',
      { reps: 10, weight: { value: 90, unit: 'kg' }, rir: 2 },
    ],
    [
      'pt',
      '12 repetições com 85 quilos, 1 na reserva',
      { reps: 12, weight: { value: 85, unit: 'kg' }, rir: 1 },
    ],
    [
      'ru',
      '10 повторений 80 кг, 2 в запасе',
      { reps: 10, weight: { value: 80, unit: 'kg' }, rir: 2 },
    ],
    ['tr', '10 tekrar 80 kilo, 2 yedekte', { reps: 10, weight: { value: 80, unit: 'kg' }, rir: 2 }],
  ])('parses all 3 slots in %s (%s)', (_lang, transcript, expected) => {
    expect(parseLogSet(transcript)).toEqual(expected);
  });

  it('parses subsets of slots with unspoken fields as null', () => {
    expect(parseLogSet('12 reps')).toEqual({ reps: 12, weight: null, rir: null });
    expect(parseLogSet('86 kg')).toEqual({
      reps: null,
      weight: { value: 86, unit: 'kg' },
      rir: null,
    });
    expect(parseLogSet('185 pounds')).toEqual({
      reps: null,
      weight: { value: 185, unit: 'lb' },
      rir: null,
    });
    expect(parseLogSet('2 in reserve')).toEqual({ reps: null, weight: null, rir: 2 });
    expect(parseLogSet('rir 3')).toEqual({ reps: null, weight: null, rir: 3 });
    expect(parseLogSet('86 kg, rir 2')).toEqual({
      reps: null,
      weight: { value: 86, unit: 'kg' },
      rir: 2,
    });
    expect(parseLogSet('12 reps, 1 in reserve')).toEqual({ reps: 12, weight: null, rir: 1 });
  });

  it('handles unlabelled pairs and mixed labelled/unlabelled pairs', () => {
    expect(parseLogSet('80 kg for 10')).toEqual({
      reps: 10,
      weight: { value: 80, unit: 'kg' },
      rir: null,
    });
    expect(parseLogSet('10 at 80 kg')).toEqual({
      reps: 10,
      weight: { value: 80, unit: 'kg' },
      rir: null,
    });
    expect(parseLogSet('80kg x 10')).toEqual({
      reps: 10,
      weight: { value: 80, unit: 'kg' },
      rir: null,
    });
    expect(parseLogSet('12 reps at 86')).toEqual({
      reps: 12,
      weight: { value: 86, unit: null },
      rir: null,
    });
    expect(parseLogSet('10 reps 100')).toEqual({
      reps: 10,
      weight: { value: 100, unit: null },
      rir: null,
    });
    expect(parseLogSet('10 at 80')).toEqual({
      reps: 10,
      weight: { value: 80, unit: null },
      rir: null,
    });
    expect(parseLogSet('10 with 80')).toEqual({
      reps: 10,
      weight: { value: 80, unit: null },
      rir: null,
    });
    expect(parseLogSet('10 mit 80')).toEqual({
      reps: 10,
      weight: { value: 80, unit: null },
      rir: null,
    });
    expect(parseLogSet('10 avec 80')).toEqual({
      reps: 10,
      weight: { value: 80, unit: null },
      rir: null,
    });
    expect(parseLogSet('10 met 80')).toEqual({
      reps: 10,
      weight: { value: 80, unit: null },
      rir: null,
    });
    expect(parseLogSet('10 z 80')).toEqual({
      reps: 10,
      weight: { value: 80, unit: null },
      rir: null,
    });
    expect(parseLogSet('10 com 80')).toEqual({
      reps: 10,
      weight: { value: 80, unit: null },
      rir: null,
    });
    expect(parseLogSet('10 с 80')).toEqual({
      reps: 10,
      weight: { value: 80, unit: null },
      rir: null,
    });
    expect(parseLogSet('80 for 10')).toEqual({
      reps: 10,
      weight: { value: 80, unit: null },
      rir: null,
    });
    expect(parseLogSet('80 por 10')).toEqual({
      reps: 10,
      weight: { value: 80, unit: null },
      rir: null,
    });
    expect(parseLogSet('80 per 10')).toEqual({
      reps: 10,
      weight: { value: 80, unit: null },
      rir: null,
    });
    expect(parseLogSet('80 на 10')).toEqual({
      reps: 10,
      weight: { value: 80, unit: null },
      rir: null,
    });
    expect(parseLogSet('80 x 10')).toEqual({
      reps: 10,
      weight: { value: 80, unit: null },
      rir: null,
    });
    expect(parseLogSet('80 * 10')).toEqual({
      reps: 10,
      weight: { value: 80, unit: null },
      rir: null,
    });
  });

  it('handles weight keywords without unit and zero weight', () => {
    expect(parseLogSet('10 reps, weight 80')).toEqual({
      reps: 10,
      weight: { value: 80, unit: null },
      rir: null,
    });
    expect(parseLogSet('peso 72.5')).toEqual({
      reps: null,
      weight: { value: 72.5, unit: null },
      rir: null,
    });
    expect(parseLogSet('0 kg')).toEqual({
      reps: null,
      weight: { value: 0, unit: 'kg' },
      rir: null,
    });
    expect(parseLogSet('10 reps at zero kg')).toEqual({
      reps: 10,
      weight: { value: 0, unit: 'kg' },
      rir: null,
    });
  });

  it('prioritizes RIR phrases wrapping a reps keyword over reps', () => {
    expect(parseLogSet('10 reps at 80 kg, 2 reps in reserve')).toEqual({
      reps: 10,
      weight: { value: 80, unit: 'kg' },
      rir: 2,
    });
    expect(parseLogSet('10 reps at 80 kg, 2 reps left')).toEqual({
      reps: 10,
      weight: { value: 80, unit: 'kg' },
      rir: 2,
    });
    expect(parseLogSet('10 Wdh bei 80 kg, 2 Wdh übrig')).toEqual({
      reps: 10,
      weight: { value: 80, unit: 'kg' },
      rir: 2,
    });
    expect(parseLogSet('10 tekrar 80 kilo 2 tekrar kaldı')).toEqual({
      reps: 10,
      weight: { value: 80, unit: 'kg' },
      rir: 2,
    });
  });

  it('handles RPE conversion and to-failure phrases across all 10 languages', () => {
    expect(parseLogSet('10 reps at 80 kg, RPE 8')).toEqual({
      reps: 10,
      weight: { value: 80, unit: 'kg' },
      rir: 2,
    });
    expect(parseLogSet('8.5 rpe')).toEqual({ reps: null, weight: null, rir: 1.5 });
    expect(parseLogSet('rpe 10')).toEqual({ reps: null, weight: null, rir: 0 });
    expect(parseLogSet('rpe 1')).toEqual({ reps: null, weight: null, rir: 9 });

    for (const phrase of [
      'to failure',
      'bis zum Muskelversagen',
      'al fallo',
      "à l'échec",
      'a cedimento',
      'tot falen',
      'do załamania',
      'do upadku',
      'até à falha',
      'до отказа',
      'tükenişe',
    ]) {
      expect(parseLogSet(`8 reps at 100 kg ${phrase}`)).toEqual({
        reps: 8,
        weight: { value: 100, unit: 'kg' },
        rir: 0,
      });
    }
  });

  it('handles spelled numbers, decimals, zero variants, and French compounds', () => {
    expect(parseLogSet('twelve reps at eighty two point five kilos, two in reserve')).toEqual({
      reps: 12,
      weight: { value: 82.5, unit: 'kg' },
      rir: 2,
    });
    expect(parseLogSet('quatre vingt kilos pour dix')).toEqual({
      reps: 10,
      weight: { value: 80, unit: 'kg' },
      rir: null,
    });
    expect(parseLogSet('10 reps at soixante dix kg')).toEqual({
      reps: 10,
      weight: { value: 70, unit: 'kg' },
      rir: null,
    });
    expect(parseLogSet('10 reps at quatre vingt dix kg')).toEqual({
      reps: 10,
      weight: { value: 90, unit: 'kg' },
      rir: null,
    });
    expect(parseLogSet('quatre vingt dix sept kg')).toEqual({
      reps: null,
      weight: { value: 97, unit: 'kg' },
      rir: null,
    });
    expect(parseLogSet('null im tank')).toEqual({ reps: null, weight: null, rir: 0 });
    expect(parseLogSet('cero en reserva')).toEqual({ reps: null, weight: null, rir: 0 });
    expect(parseLogSet('ноль в запасе')).toEqual({ reps: null, weight: null, rir: 0 });
    expect(parseLogSet('sıfır yedekte')).toEqual({ reps: null, weight: null, rir: 0 });
    expect(parseLogSet('10 reps, 0.5 rir')).toEqual({ reps: 10, weight: null, rir: 0.5 });
  });

  it('rejects out-of-range, conflicting, ambiguous, or empty inputs', () => {
    expect(parseLogSet('rir 12')).toBeNull();
    expect(parseLogSet('rir 10')).toBeNull();
    expect(parseLogSet('rir -1')).toBeNull();
    expect(parseLogSet('rpe 0')).toBeNull();
    expect(parseLogSet('rpe 11')).toBeNull();
    expect(parseLogSet('0 reps')).toBeNull();
    expect(parseLogSet('null reps')).toBeNull();
    expect(parseLogSet('1000 reps')).toBeNull();
    expect(parseLogSet('10.5 reps')).toBeNull();
    expect(parseLogSet('-5 reps')).toBeNull();
    expect(parseLogSet('10.5 at 80 kg')).toBeNull();
    expect(parseLogSet('-50 kg')).toBeNull();
    expect(parseLogSet('weight -10')).toBeNull();
    expect(parseLogSet('2500 kg')).toBeNull();
    expect(parseLogSet('10 reps 12 reps')).toBeNull();
    expect(parseLogSet('80 kg 90 kg')).toBeNull();
    expect(parseLogSet('rir 2 to failure')).toBeNull();
    expect(parseLogSet('80')).toBeNull();
    expect(parseLogSet('10 80')).toBeNull();
    expect(parseLogSet('bananas')).toBeNull();
    expect(parseLogSet('')).toBeNull();
  });
});

describe('parseRestTimer', () => {
  it.each([
    'skip rest',
    'stop',
    'cancel timer',
    'Pause überspringen',
    'abbrechen',
    'saltar descanso',
    'omitir',
    'passer le repos',
    'annuler',
    'ferma recupero',
    'annulla',
    'rust overslaan',
    'annuleer',
    'pomiń przerwę',
    'przerwij',
    'pular descanso',
    'пропустить отдых',
    'отменить',
    'dinlenmeyi atla',
    'iptal',
  ])('parses skip cue "%s"', (transcript) => {
    expect(parseRestTimer(transcript)).toEqual({ action: 'skip' });
  });

  it('parses add and subtract adjustments across all 10 languages', () => {
    expect(parseRestTimer('+30')).toEqual({ action: 'adjust', deltaSeconds: 30 });
    expect(parseRestTimer('+ 15s')).toEqual({ action: 'adjust', deltaSeconds: 15 });
    expect(parseRestTimer('-15')).toEqual({ action: 'adjust', deltaSeconds: -15 });
    expect(parseRestTimer('- 30 seconds')).toEqual({ action: 'adjust', deltaSeconds: -30 });
    expect(parseRestTimer('add 2 minutes')).toEqual({ action: 'adjust', deltaSeconds: 120 });
    expect(parseRestTimer('add 2')).toEqual({ action: 'adjust', deltaSeconds: 120 });
    expect(parseRestTimer('add 20')).toEqual({ action: 'adjust', deltaSeconds: 20 });
    expect(parseRestTimer('add time')).toEqual({ action: 'adjust', deltaSeconds: 15 });
    expect(parseRestTimer('less rest')).toEqual({ action: 'adjust', deltaSeconds: -15 });
    expect(parseRestTimer('subtract half a minute')).toEqual({
      action: 'adjust',
      deltaSeconds: -30,
    });

    expect(parseRestTimer('noch 30 Sekunden dazu')).toEqual({ action: 'adjust', deltaSeconds: 30 });
    expect(parseRestTimer('30 Sekunden weniger')).toEqual({ action: 'adjust', deltaSeconds: -30 });
    expect(parseRestTimer('añade 20 segundos')).toEqual({ action: 'adjust', deltaSeconds: 20 });
    expect(parseRestTimer('resta 15 segundos')).toEqual({ action: 'adjust', deltaSeconds: -15 });
    expect(parseRestTimer('ajoute 30 secondes')).toEqual({ action: 'adjust', deltaSeconds: 30 });
    expect(parseRestTimer('enlève 15 secondes')).toEqual({ action: 'adjust', deltaSeconds: -15 });
    expect(parseRestTimer('aggiungi 30 secondi')).toEqual({ action: 'adjust', deltaSeconds: 30 });
    expect(parseRestTimer('togli 15 secondi')).toEqual({ action: 'adjust', deltaSeconds: -15 });
    expect(parseRestTimer('voeg 30 seconden toe')).toEqual({ action: 'adjust', deltaSeconds: 30 });
    expect(parseRestTimer('15 seconden minder')).toEqual({ action: 'adjust', deltaSeconds: -15 });
    expect(parseRestTimer('dodaj 30 sekund')).toEqual({ action: 'adjust', deltaSeconds: 30 });
    expect(parseRestTimer('odejmij 15 sekund')).toEqual({ action: 'adjust', deltaSeconds: -15 });
    expect(parseRestTimer('adiciona 30 segundos')).toEqual({ action: 'adjust', deltaSeconds: 30 });
    expect(parseRestTimer('tira 15 segundos')).toEqual({ action: 'adjust', deltaSeconds: -15 });
    expect(parseRestTimer('добавь 30 секунд')).toEqual({ action: 'adjust', deltaSeconds: 30 });
    expect(parseRestTimer('убери 15 секунд')).toEqual({ action: 'adjust', deltaSeconds: -15 });
    expect(parseRestTimer('30 saniye ekle')).toEqual({ action: 'adjust', deltaSeconds: 30 });
    expect(parseRestTimer('15 saniye çıkar')).toEqual({ action: 'adjust', deltaSeconds: -15 });
  });

  it('parses start rest durations and bare rest cues', () => {
    expect(parseRestTimer('90 seconds')).toEqual({ action: 'start', seconds: 90 });
    expect(parseRestTimer('2 minutes 30')).toEqual({ action: 'start', seconds: 150 });
    expect(parseRestTimer('1:30')).toEqual({ action: 'start', seconds: 90 });
    expect(parseRestTimer('half a minute')).toEqual({ action: 'start', seconds: 30 });
    expect(parseRestTimer('a minute and a half')).toEqual({ action: 'start', seconds: 90 });
    expect(parseRestTimer('eineinhalb Minuten')).toEqual({ action: 'start', seconds: 90 });
    expect(parseRestTimer('anderhalve minuut')).toEqual({ action: 'start', seconds: 90 });
    expect(parseRestTimer('полминуты')).toEqual({ action: 'start', seconds: 30 });
    expect(parseRestTimer('полторы минуты')).toEqual({ action: 'start', seconds: 90 });
    expect(parseRestTimer('bir buçuk dakika')).toEqual({ action: 'start', seconds: 90 });
    expect(parseRestTimer('rest 10 seconds')).toEqual({ action: 'start', seconds: 15 });
    expect(parseRestTimer('rest 20 minutes')).toEqual({ action: 'start', seconds: 600 });
    expect(parseRestTimer('rest 2')).toEqual({ action: 'start', seconds: 120 });
    expect(parseRestTimer('rest 90')).toEqual({ action: 'start', seconds: 90 });

    for (const cue of [
      'start rest',
      'rest timer',
      'Pause starten',
      'iniciar descanso',
      'lancer le repos',
      'avvia recupero',
      'start rust',
      'uruchom przerwę',
      'запустить отдых',
      'dinlenmeyi başlat',
    ]) {
      expect(parseRestTimer(cue)).toEqual({ action: 'start', seconds: null });
    }
  });

  it('rejects out-of-range or unparseable rest commands', () => {
    expect(parseRestTimer('rest 5 hours')).toBeNull();
    expect(parseRestTimer('rest 0 seconds')).toBeNull();
    expect(parseRestTimer('rest 12')).toBeNull();
    expect(parseRestTimer('add 0 seconds')).toBeNull();
    expect(parseRestTimer('add 7')).toBeNull();
    expect(parseRestTimer('add 15 minutes')).toBeNull();
    expect(parseRestTimer('add and subtract 15')).toBeNull();
    expect(parseRestTimer('90')).toBeNull();
    expect(parseRestTimer('bananas')).toBeNull();
    expect(parseRestTimer('')).toBeNull();
  });
});

describe('parseSessionNote', () => {
  it.each([
    ['en', 'Add a note: Keep elbows tucked!', 'Keep elbows tucked!'],
    ['de', 'Notiz hinzufügen: Gewicht nächstes Mal erhöhen', 'Gewicht nächstes Mal erhöhen'],
    ['es', 'Añadir nota, usar cinturón en la última', 'usar cinturón en la última'],
    ['fr', 'Ajouter une note: Épaule gauche sensible', 'Épaule gauche sensible'],
    ['it', 'Aggiungi una nota: Presa leggermente più stretta', 'Presa leggermente più stretta'],
    ['nl', 'Notitie toevoegen: Langzamer laten zakken', 'Langzamer laten zakken'],
    ['pl', 'Dodaj notatkę: Wolniejsze opuszczanie', 'Wolniejsze opuszczanie'],
    ['pt', 'Adicionar nota: Subir carga na próxima', 'Subir carga na próxima'],
    ['ru', 'Добавить заметку: Локти ближе к корпусу', 'Локти ближе к корпусу'],
    ['tr', 'Not ekle: Omuz biraz gergin', 'Omuz biraz gergin'],
  ])('strips %s prefix while preserving body casing', (_lang, transcript, expected) => {
    expect(parseSessionNote(transcript)).toBe(expected);
  });

  it('preserves plain note text and does not strip English negation "Not"', () => {
    expect(parseSessionNote('Keep elbows tucked')).toBe('Keep elbows tucked');
    expect(parseSessionNote('Not bad at all today')).toBe('Not bad at all today');
    expect(parseSessionNote('Note: Deep pause at bottom')).toBe('Deep pause at bottom');
  });

  it('truncates to MAX_NOTE_LENGTH and returns null when empty', () => {
    const longBody = 'a'.repeat(MAX_NOTE_LENGTH + 50);
    expect(parseSessionNote(`Add a note: ${longBody}`)).toHaveLength(MAX_NOTE_LENGTH);
    expect(parseSessionNote('add a note')).toBeNull();
    expect(parseSessionNote('Notiz hinzufügen')).toBeNull();
    expect(parseSessionNote('Not ekle')).toBeNull();
    expect(parseSessionNote('   ')).toBeNull();
  });
});

describe('resolveWorkoutVoiceCommand', () => {
  it('dispatches all workout voice classes and reports unparseable commands', () => {
    expect(resolveWorkoutVoiceCommand('log_set', '12 reps at 86 kg, 3 in reserve')).toEqual({
      ok: true,
      action: {
        kind: 'logSet',
        slots: { reps: 12, weight: { value: 86, unit: 'kg' }, rir: 3 },
      },
    });
    expect(resolveWorkoutVoiceCommand('rest_timer', 'skip rest')).toEqual({
      ok: true,
      action: { kind: 'restTimer', command: { action: 'skip' } },
    });
    expect(resolveWorkoutVoiceCommand('session_note', 'Add a note: Slow eccentric')).toEqual({
      ok: true,
      action: { kind: 'sessionNote', text: 'Slow eccentric' },
    });
    expect(resolveWorkoutVoiceCommand('skip_set', 'skip set')).toEqual({
      ok: true,
      action: { kind: 'skipSet' },
    });
    expect(resolveWorkoutVoiceCommand('next_exercise', 'next exercise')).toEqual({
      ok: true,
      action: { kind: 'nextExercise' },
    });

    expect(resolveWorkoutVoiceCommand('log_set', 'gibberish')).toEqual({
      ok: false,
      label: 'log_set',
    });
    expect(resolveWorkoutVoiceCommand('rest_timer', 'rest 5 hours')).toEqual({
      ok: false,
      label: 'rest_timer',
    });
    expect(resolveWorkoutVoiceCommand('session_note', 'add a note')).toEqual({
      ok: false,
      label: 'session_note',
    });
  });
});

describe('parseLogSet phrasing that once read a wrong number', () => {
  const read = (text: string) => {
    const slots = parseLogSet(text);

    return slots && [slots.weight?.value ?? null, slots.reps, slots.rir];
  };

  it.each([
    ['eighty kilos for 4 rpe 9', [80, 4, 1]],
    ['105 kg for 6 rpe 8', [105, 6, 2]],
    ['two hundred for four rpe nine', [200, 4, 1]],
    ['100 kg for 5 rir 2', [100, 5, 2]],
    ['2 rir 75 kilos 10 reps', [75, 10, 2]],
    ['felt like an 8 rpe', [null, null, 2]],
    ['actually 65 kilos not 60', [65, null, null]],
    ['no wait 10 reps not 9', [null, 10, null]],
    ['wait no 12 reps not 10', [null, 12, null]],
    ['squeezed out one extra so 9 reps', [null, 9, null]],
    ['that last one makes nine reps', [null, 9, null]],
    ['yeah ten reps and i had two more', [null, 10, null]],
    ['update reps to 7', [null, 7, null]],
    ['12 reps at 86', [86, 12, null]],
  ])('reads "%s"', (text, expected) => {
    expect(read(text)).toEqual(expected);
  });

  it('refuses a rewrite it cannot read instead of taking the new number as a weight', () => {
    expect(parseLogSet('change those 12 reps to 10')).toBeNull();
  });
});
