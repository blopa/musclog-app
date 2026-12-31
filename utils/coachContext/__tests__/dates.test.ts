import type { DateReference } from '@/utils/coachContext/types';
import { parseDateReference } from '@/utils/coachContext/dates';

const THURSDAY = new Date(2026, 11, 3, 10, 0);
const MONDAY = new Date(2026, 10, 30, 10, 0);

const day = (month: number, date: number): DateReference => ({
  kind: 'day',
  day: new Date(2026, month - 1, date),
});

const range = (from: [number, number], to: [number, number]): DateReference => ({
  kind: 'range',
  from: new Date(2026, from[0] - 1, from[1]),
  to: new Date(2026, to[0] - 1, to[1]),
});

describe('parseDateReference on a Thursday (2026-12-03)', () => {
  it.each<[string, string, DateReference | null]>([
    ['en-US', 'I trained today', day(12, 3)],
    ['en-US', 'yesterday', day(12, 2)],
    ['en-US', 'the day before yesterday', day(12, 1)],
    ['en-US', 'tomorrow', day(12, 4)],
    ['en-US', '3 days ago', day(11, 30)],
    ['en-US', 'last friday', day(11, 27)],
    ['en-US', 'thursday', day(12, 3)],
    ['en-US', 'last thursday', day(11, 26)],
    ['en-US', 'last week', range([11, 23], [11, 29])],
    ['en-US', 'this week', range([11, 30], [12, 3])],
    ['en-US', 'today and last week', day(12, 3)],
    ['en-US', 'week', null],
    ['en-US', 'hello there', null],
    ['en-US', 'monday or friday', null],
    ['en-US', '61 days ago', null],
    ['en-US', '0 days ago', null],
    ['en-US', '', null],

    ['es-ES', 'hoy', day(12, 3)],
    ['es-ES', 'ayer', day(12, 2)],
    ['es-ES', 'anteayer', day(12, 1)],
    ['es-ES', 'antes de ayer', day(12, 1)],
    ['es-ES', 'mañana', day(12, 4)],
    ['es-ES', 'hace 2 días', day(12, 1)],
    ['es-ES', '3 días atrás', day(11, 30)],
    ['es-ES', 'el lunes pasado', day(11, 30)],
    ['es-ES', 'el jueves pasado', day(11, 26)],
    ['es-ES', 'la semana pasada', range([11, 23], [11, 29])],
    ['es-ES', 'esta semana', range([11, 30], [12, 3])],

    ['nl-NL', 'vandaag', day(12, 3)],
    ['nl-NL', 'gisteren', day(12, 2)],
    ['nl-NL', 'eergisteren', day(12, 1)],
    ['nl-NL', 'morgen', day(12, 4)],
    ['nl-NL', '3 dagen geleden', day(11, 30)],
    ['nl-NL', 'vrijdag', day(11, 27)],
    ['nl-NL', 'vorige donderdag', day(11, 26)],
    ['nl-NL', 'vorige week', range([11, 23], [11, 29])],
    ['nl-NL', 'deze week', range([11, 30], [12, 3])],

    ['pt-BR', 'hoje', day(12, 3)],
    ['pt-BR', 'ontem', day(12, 2)],
    ['pt-BR', 'anteontem', day(12, 1)],
    ['pt-BR', 'amanhã', day(12, 4)],
    ['pt-BR', 'há 2 dias', day(12, 1)],
    ['pt-BR', '5 dias atrás', day(11, 28)],
    ['pt-BR', 'segunda-feira passada', day(11, 30)],
    ['pt-BR', 'quinta-feira passada', day(11, 26)],
    ['pt-BR', 'semana passada', range([11, 23], [11, 29])],
    ['pt-BR', 'esta semana', range([11, 30], [12, 3])],

    ['ru-RU', 'сегодня', day(12, 3)],
    ['ru-RU', 'вчера', day(12, 2)],
    ['ru-RU', 'позавчера', day(12, 1)],
    ['ru-RU', 'завтра', day(12, 4)],
    ['ru-RU', '3 дня назад', day(11, 30)],
    ['ru-RU', '5 дней назад', day(11, 28)],
    ['ru-RU', 'в прошлый понедельник', day(11, 30)],
    ['ru-RU', 'в прошлую пятницу', day(11, 27)],
    ['ru-RU', 'в прошлый четверг', day(11, 26)],
    ['ru-RU', 'в четверг', day(12, 3)],
    ['ru-RU', 'на прошлой неделе', range([11, 23], [11, 29])],
    ['ru-RU', 'на этой неделе', range([11, 30], [12, 3])],

    ['de-DE', 'heute', day(12, 3)],
    ['de-DE', 'gestern', day(12, 2)],
    ['de-DE', 'vorgestern', day(12, 1)],
    ['de-DE', 'morgen', day(12, 4)],
    ['de-DE', 'vor 3 Tagen', day(11, 30)],
    ['de-DE', 'vor 1 Tag', day(12, 2)],
    ['de-DE', 'am Montag', day(11, 30)],
    ['de-DE', 'letzten Donnerstag', day(11, 26)],
    ['de-DE', 'letzte Woche', range([11, 23], [11, 29])],
    ['de-DE', 'diese Woche', range([11, 30], [12, 3])],

    ['fr-FR', "aujourd'hui", day(12, 3)],
    ['fr-FR', 'hier', day(12, 2)],
    ['fr-FR', 'avant-hier', day(12, 1)],
    ['fr-FR', 'demain', day(12, 4)],
    ['fr-FR', 'il y a 4 jours', day(11, 29)],
    ['fr-FR', 'lundi dernier', day(11, 30)],
    ['fr-FR', 'dimanche dernier', day(11, 29)],
    ['fr-FR', 'mardi', day(12, 1)],
    ['fr-FR', 'la semaine dernière', range([11, 23], [11, 29])],
    ['fr-FR', 'cette semaine', range([11, 30], [12, 3])],

    ['it-IT', 'oggi', day(12, 3)],
    ['it-IT', 'ieri', day(12, 2)],
    ['it-IT', "l'altro ieri", day(12, 1)],
    ['it-IT', 'ieri l altro', day(12, 1)],
    ['it-IT', 'domani', day(12, 4)],
    ['it-IT', '2 giorni fa', day(12, 1)],
    ['it-IT', 'lunedì scorso', day(11, 30)],
    ['it-IT', 'la settimana scorsa', range([11, 23], [11, 29])],
    ['it-IT', 'questa settimana', range([11, 30], [12, 3])],

    ['pl-PL', 'dziś', day(12, 3)],
    ['pl-PL', 'wczoraj', day(12, 2)],
    ['pl-PL', 'przedwczoraj', day(12, 1)],
    ['pl-PL', 'jutro', day(12, 4)],
    ['pl-PL', '3 dni temu', day(11, 30)],
    ['pl-PL', '1 dzień temu', day(12, 2)],
    ['pl-PL', 'w zeszłą sobotę', day(11, 28)],
    ['pl-PL', 'w czwartek', day(12, 3)],
    ['pl-PL', 'w zeszłym tygodniu', range([11, 23], [11, 29])],
    ['pl-PL', 'w tym tygodniu', range([11, 30], [12, 3])],

    ['tr-TR', 'bugün', day(12, 3)],
    ['tr-TR', 'dün', day(12, 2)],
    ['tr-TR', 'evvelsi gün', day(12, 1)],
    ['tr-TR', 'önceki gün', day(12, 1)],
    ['tr-TR', 'yarın', day(12, 4)],
    ['tr-TR', '3 gün önce', day(11, 30)],
    ['tr-TR', '2 gün evvel', day(12, 1)],
    ['tr-TR', 'geçen pazartesi', day(11, 30)],
    ['tr-TR', 'salı', day(12, 1)],
    ['tr-TR', 'pazar', day(11, 29)],
    ['tr-TR', 'geçen hafta', range([11, 23], [11, 29])],
    ['tr-TR', 'bu hafta', range([11, 30], [12, 3])],
  ])('%s: %j', (language, message, expected) => {
    expect(parseDateReference(message, language, THURSDAY)).toEqual(expected);
  });
});

describe('parseDateReference on a Monday (2026-11-30)', () => {
  it.each<[string, DateReference | null]>([
    ['today', day(11, 30)],
    ['monday', day(11, 30)],
    ['last monday', day(11, 23)],
    ['last sunday', day(11, 29)],
    ['last week', range([11, 23], [11, 29])],
    ['this week', range([11, 30], [11, 30])],
  ])('en-US: %s', (message, expected) => {
    expect(parseDateReference(message, 'en-US', MONDAY)).toEqual(expected);
  });
});

describe('parseDateReference on a Sunday (2026-12-06)', () => {
  it('counts this week from its Monday through Sunday', () => {
    expect(parseDateReference('this week', 'en-US', new Date(2026, 11, 6, 9))).toEqual(
      range([11, 30], [12, 6])
    );
  });
});

describe('parseDateReference language selection', () => {
  it.each<[string, string, DateReference | null]>([
    ['fr-FR', 'I trained last week', range([11, 23], [11, 29])],
    ['de-DE', 'yesterday', day(12, 2)],
    ['xx-YY', 'tomorrow', day(12, 4)],
    ['es', 'hoy', day(12, 3)],
    ['pt-PT', 'ontem', day(12, 2)],
    ['EN-us', 'today', day(12, 3)],
    ['fr-FR', 'hoy', null],
  ])('app language %s reads %j', (language, message, expected) => {
    expect(parseDateReference(message, language, THURSDAY)).toEqual(expected);
  });
});

describe('parseDateReference tokenisation', () => {
  it('folds Cyrillic й the same in message and lexicon', () => {
    const decomposed = 'в ' + 'прошлый'.normalize('NFD') + ' понедельник';
    expect(parseDateReference(decomposed, 'ru-RU', THURSDAY)).toEqual(day(11, 30));
    expect(parseDateReference('ПРОШЛЫЙ понедельник', 'ru-RU', THURSDAY)).toEqual(day(11, 30));
  });

  it('splits on curly apostrophes', () => {
    expect(parseDateReference('aujourd’hui', 'fr-FR', THURSDAY)).toEqual(day(12, 3));
  });

  it('reads days ago across a DST-shaped date without 24-hour arithmetic', () => {
    expect(parseDateReference('3 days ago', 'en-US', new Date(2026, 2, 10, 12))).toEqual(day(3, 7));
  });
});

describe('parseDateReference strict-before with last', () => {
  it('keeps the same weekday as today when no last is given', () => {
    expect(parseDateReference('thursday', 'en-US', THURSDAY)).toEqual(day(12, 3));
  });

  it('moves a last + today weekday back a full week', () => {
    expect(parseDateReference('last thursday', 'en-US', THURSDAY)).toEqual(day(11, 26));
  });
});

describe('morning is not tomorrow', () => {
  const now = new Date(2026, 11, 3, 10);

  it.each([
    ['es-ES', 'entreno por la mañana'],
    ['nl-NL', 'ik train in de morgen'],
    ['de-DE', 'ich trainiere am Morgen'],
  ])('%s: %s', (language, message) => {
    expect(parseDateReference(message, language, now)).toBeNull();
  });

  it('still reads a plain tomorrow', () => {
    expect(parseDateReference('qué entreno mañana', 'es-ES', now)).toEqual({
      kind: 'day',
      day: new Date(2026, 11, 4),
    });
  });
});

describe('parseDateReference in Chinese', () => {
  it.each<[string, DateReference | null]>([
    ['我昨天练了什么', day(12, 2)],
    ['前天吃了什么', day(12, 1)],
    ['3天前的训练', day(11, 30)],
    ['上周一的训练', day(11, 30)],
    ['上周的训练', range([11, 23], [11, 29])],
    ['这周练了几次', range([11, 30], [12, 3])],
    ['早上好', null],
  ])('reads %s', (message, expected) => {
    expect(parseDateReference(message, 'zh-CN', THURSDAY)).toEqual(expected);
  });
});
