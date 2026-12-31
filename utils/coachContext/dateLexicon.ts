export type DateLexiconCode =
  | 'en-us'
  | 'es-es'
  | 'nl-nl'
  | 'pt-br'
  | 'ru-ru'
  | 'de-de'
  | 'fr-fr'
  | 'it-it'
  | 'pl-pl'
  | 'tr-tr'
  | 'zh-cn';

export type DateLexiconData = {
  today: readonly string[];
  yesterday: readonly string[];
  dayBeforeYesterday: readonly string[];
  tomorrow: readonly string[];
  morningPhrases?: readonly string[];
  daysAgo: readonly string[];
  weekdays: readonly (readonly string[])[];
  last: readonly string[];
  thisWord: readonly string[];
  week: readonly string[];
};

export const DATE_LEXICONS: Record<DateLexiconCode, DateLexiconData> = {
  'en-us': {
    today: ['today'],
    yesterday: ['yesterday'],
    dayBeforeYesterday: ['day before yesterday'],
    tomorrow: ['tomorrow'],
    daysAgo: ['{n} days ago', '{n} day ago'],
    weekdays: [
      ['monday', 'mon'],
      ['tuesday', 'tue', 'tues'],
      ['wednesday', 'wed'],
      ['thursday', 'thu', 'thur', 'thurs'],
      ['friday', 'fri'],
      ['saturday'],
      ['sunday'],
    ],
    last: ['last', 'previous'],
    thisWord: ['this'],
    week: ['week'],
  },
  'es-es': {
    today: ['hoy'],
    yesterday: ['ayer'],
    dayBeforeYesterday: ['anteayer', 'antes de ayer'],
    tomorrow: ['mañana'],
    morningPhrases: ['por la mañana', 'de la mañana', 'en la mañana', 'esta mañana', 'la mañana'],
    daysAgo: ['hace {n} días', '{n} días atrás'],
    weekdays: [
      ['lunes'],
      ['martes'],
      ['miércoles'],
      ['jueves'],
      ['viernes'],
      ['sábado'],
      ['domingo'],
    ],
    last: ['pasado', 'pasada', 'anterior'],
    thisWord: ['esta', 'este'],
    week: ['semana'],
  },
  'nl-nl': {
    today: ['vandaag'],
    yesterday: ['gisteren'],
    dayBeforeYesterday: ['eergisteren'],
    tomorrow: ['morgen'],
    morningPhrases: ['in de morgen', 'de morgen', 'vanmorgen', 's morgens'],
    daysAgo: ['{n} dagen geleden', '{n} dag geleden'],
    weekdays: [
      ['maandag'],
      ['dinsdag'],
      ['woensdag'],
      ['donderdag'],
      ['vrijdag'],
      ['zaterdag'],
      ['zondag'],
    ],
    last: ['vorige', 'afgelopen'],
    thisWord: ['deze', 'dit'],
    week: ['week'],
  },
  'pt-br': {
    today: ['hoje'],
    yesterday: ['ontem'],
    dayBeforeYesterday: ['anteontem', 'antes de ontem'],
    tomorrow: ['amanhã'],
    daysAgo: ['há {n} dias', '{n} dias atrás', 'há {n} dia', '{n} dia atrás'],
    weekdays: [
      ['segunda', 'segunda feira'],
      ['terça', 'terça feira'],
      ['quarta', 'quarta feira'],
      ['quinta', 'quinta feira'],
      ['sexta', 'sexta feira'],
      ['sábado'],
      ['domingo'],
    ],
    last: ['passado', 'passada'],
    thisWord: ['esta', 'este'],
    week: ['semana'],
  },
  'ru-ru': {
    today: ['сегодня'],
    yesterday: ['вчера'],
    dayBeforeYesterday: ['позавчера'],
    tomorrow: ['завтра'],
    daysAgo: ['{n} день назад', '{n} дня назад', '{n} дней назад'],
    weekdays: [
      ['понедельник', 'понедельника', 'понедельнике'],
      ['вторник', 'вторника', 'вторнике'],
      ['среда', 'среду', 'среды', 'среде'],
      ['четверг', 'четверга', 'четверге'],
      ['пятница', 'пятницу', 'пятницы', 'пятнице'],
      ['суббота', 'субботу', 'субботы', 'субботе'],
      ['воскресенье', 'воскресенья', 'воскресенью'],
    ],
    last: ['прошлый', 'прошлую', 'прошлой', 'прошлая'],
    thisWord: ['этот', 'эта', 'эту', 'этой'],
    week: ['неделя', 'неделю', 'недели', 'неделе'],
  },
  'de-de': {
    today: ['heute'],
    yesterday: ['gestern'],
    dayBeforeYesterday: ['vorgestern'],
    tomorrow: ['morgen'],
    morningPhrases: ['am morgen', 'heute morgen', 'morgens', 'jeden morgen'],
    daysAgo: ['vor {n} Tag', 'vor {n} Tagen'],
    weekdays: [
      ['Montag'],
      ['Dienstag'],
      ['Mittwoch'],
      ['Donnerstag'],
      ['Freitag'],
      ['Samstag', 'Sonnabend'],
      ['Sonntag'],
    ],
    last: ['letzten', 'letzte', 'letzter', 'letztes'],
    thisWord: ['diese', 'dieser', 'dieses', 'diesen'],
    week: ['Woche'],
  },
  'fr-fr': {
    today: ["aujourd'hui"],
    yesterday: ['hier'],
    dayBeforeYesterday: ['avant-hier'],
    tomorrow: ['demain'],
    daysAgo: ['il y a {n} jour', 'il y a {n} jours'],
    weekdays: [
      ['lundi'],
      ['mardi'],
      ['mercredi'],
      ['jeudi'],
      ['vendredi'],
      ['samedi'],
      ['dimanche'],
    ],
    last: ['dernier', 'dernière', 'derniere'],
    thisWord: ['cette', 'ce', 'cet'],
    week: ['semaine'],
  },
  'it-it': {
    today: ['oggi'],
    yesterday: ['ieri'],
    dayBeforeYesterday: ["l'altro ieri", "ieri l'altro"],
    tomorrow: ['domani'],
    daysAgo: ['{n} giorni fa', '{n} giorno fa'],
    weekdays: [
      ['lunedì'],
      ['martedì'],
      ['mercoledì'],
      ['giovedì'],
      ['venerdì'],
      ['sabato'],
      ['domenica'],
    ],
    last: ['scorso', 'scorsa'],
    thisWord: ['questo', 'questa'],
    week: ['settimana'],
  },
  'pl-pl': {
    today: ['dziś', 'dzisiaj'],
    yesterday: ['wczoraj'],
    dayBeforeYesterday: ['przedwczoraj'],
    tomorrow: ['jutro'],
    daysAgo: ['{n} dni temu', '{n} dzień temu'],
    weekdays: [
      ['poniedziałek', 'poniedziałku'],
      ['wtorek', 'wtorku'],
      ['środa', 'środy', 'środzie'],
      ['czwartek', 'czwartku'],
      ['piątek', 'piątku'],
      ['sobota', 'sobotę', 'soboty', 'sobocie'],
      ['niedziela', 'niedzielę', 'niedzieli'],
    ],
    last: ['zeszły', 'zeszła', 'zeszłą', 'zeszłym', 'zeszłej', 'ostatni', 'ostatnia'],
    thisWord: ['ten', 'ta', 'tej', 'tym'],
    week: ['tydzień', 'tygodnia', 'tygodniu', 'tygodnie'],
  },
  'tr-tr': {
    today: ['bugün'],
    yesterday: ['dün'],
    dayBeforeYesterday: ['evvelsi gün', 'evvelki gün', 'önceki gün'],
    tomorrow: ['yarın'],
    daysAgo: ['{n} gün önce', '{n} gün evvel'],
    weekdays: [
      ['pazartesi'],
      ['salı'],
      ['çarşamba'],
      ['perşembe'],
      ['cuma'],
      ['cumartesi'],
      ['pazar'],
    ],
    last: ['geçen', 'önceki'],
    thisWord: ['bu'],
    week: ['hafta'],
  },
  'zh-cn': {
    today: ['今天', '今日'],
    yesterday: ['昨天', '昨日', '昨晚'],
    dayBeforeYesterday: ['前天'],
    tomorrow: ['明天', '明日'],
    daysAgo: ['{n}天前', '{n}天之前'],
    weekdays: [
      ['周一', '星期一', '礼拜一'],
      ['周二', '星期二', '礼拜二'],
      ['周三', '星期三', '礼拜三'],
      ['周四', '星期四', '礼拜四'],
      ['周五', '星期五', '礼拜五'],
      ['周六', '星期六', '礼拜六'],
      ['周日', '周天', '星期日', '星期天', '礼拜天', '礼拜日'],
    ],
    last: ['上周', '上星期', '上礼拜', '上个星期', '上个礼拜', '上个周'],
    thisWord: ['这', '本'],
    week: ['周', '星期', '礼拜'],
  },
};
