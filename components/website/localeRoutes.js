const websiteRoutes = require('./websiteRoutes.json');

const WEBSITE_LOCALES = [
  { prefix: 'en', hreflang: 'en', language: 'en-US', ogLocale: 'en_US' },
  { prefix: 'es', hreflang: 'es', language: 'es-ES', ogLocale: 'es_ES' },
  { prefix: 'nl', hreflang: 'nl', language: 'nl-NL', ogLocale: 'nl_NL' },
  { prefix: 'pt-br', hreflang: 'pt-BR', language: 'pt-BR', ogLocale: 'pt_BR' },
  { prefix: 'ru', hreflang: 'ru', language: 'ru-RU', ogLocale: 'ru_RU' },
  { prefix: 'de', hreflang: 'de', language: 'de-DE', ogLocale: 'de_DE' },
  { prefix: 'fr', hreflang: 'fr', language: 'fr-FR', ogLocale: 'fr_FR' },
  { prefix: 'it', hreflang: 'it', language: 'it-IT', ogLocale: 'it_IT' },
  { prefix: 'pl', hreflang: 'pl', language: 'pl-PL', ogLocale: 'pl_PL' },
  { prefix: 'tr', hreflang: 'tr', language: 'tr-TR', ogLocale: 'tr_TR' },
  { prefix: 'zh-cn', hreflang: 'zh-CN', language: 'zh-CN', ogLocale: 'zh_CN' },
];

const DEFAULT_LOCALE_PREFIX = 'en';
const LANGUAGE_STORAGE_KEY = 'musclog_lang';
const X_DEFAULT = 'x-default';

const LOCALE_BY_PREFIX = new Map(WEBSITE_LOCALES.map((locale) => [locale.prefix, locale]));

function isLocalePrefix(value) {
  return typeof value === 'string' && LOCALE_BY_PREFIX.has(value);
}

function localeByPrefix(prefix) {
  return LOCALE_BY_PREFIX.get(prefix) ?? WEBSITE_LOCALES[0];
}

function localeForLanguage(language) {
  const tag = String(language ?? '').toLowerCase();
  const exact = WEBSITE_LOCALES.find((locale) => locale.language.toLowerCase() === tag);
  if (exact) {
    return exact;
  }

  const primary = tag.split('-')[0];
  return (
    WEBSITE_LOCALES.find((locale) => locale.language.toLowerCase().split('-')[0] === primary) ??
    localeByPrefix(DEFAULT_LOCALE_PREFIX)
  );
}

function splitPath(value) {
  const match = /^([^?#]*)(.*)$/.exec(String(value));
  const rawPath = match[1] || '/';
  const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') || '/' : rawPath;
  return { path: path.startsWith('/') ? path : `/${path}`, tail: match[2] };
}

const registeredRoutes = Object.values(websiteRoutes);

function localeScopeOf(path) {
  const { path: normalized } = splitPath(path);
  let best = null;
  for (const route of registeredRoutes) {
    const isExact = route.path === normalized;
    const isAncestor = route.path !== '/' && normalized.startsWith(`${route.path}/`);
    if ((isExact || isAncestor) && (!best || route.path.length > best.path.length)) {
      best = route;
    }
  }

  return best ? (best.locales ?? 'all') : null;
}

function localePrefixesFor(path) {
  const scope = localeScopeOf(path);
  if (scope === 'all') {
    return WEBSITE_LOCALES.map((locale) => locale.prefix);
  }

  return scope === 'en' ? [DEFAULT_LOCALE_PREFIX] : [];
}

function localizedPath(path, prefix = DEFAULT_LOCALE_PREFIX) {
  const { path: logical, tail } = splitPath(path);
  const available = localePrefixesFor(logical);
  if (available.length === 0) {
    return `${logical}${tail}`;
  }

  const chosen = available.includes(prefix) ? prefix : DEFAULT_LOCALE_PREFIX;
  return `/${chosen}${logical === '/' ? '' : logical}${tail}`;
}

function parsePublicPath(pathname) {
  const { path, tail } = splitPath(pathname);
  const [, first = '', ...rest] = path.split('/');
  if (isLocalePrefix(first)) {
    return {
      locale: localeByPrefix(first),
      path: rest.length > 0 ? `/${rest.join('/')}` : '/',
      tail,
    };
  }

  return { locale: null, path, tail };
}

function stripLocalePrefix(pathname) {
  return parsePublicPath(pathname).path;
}

function hreflangAlternatePaths(path) {
  if (localeScopeOf(path) !== 'all') {
    return [];
  }

  return [
    ...WEBSITE_LOCALES.map((locale) => [locale.hreflang, localizedPath(path, locale.prefix)]),
    [X_DEFAULT, localizedPath(path, DEFAULT_LOCALE_PREFIX)],
  ];
}

function legacyForwardPath(pathname, search = '', hash = '') {
  const parsed = parsePublicPath(pathname);
  if (parsed.locale || localePrefixesFor(parsed.path).length === 0) {
    return null;
  }

  return `${localizedPath(parsed.path, DEFAULT_LOCALE_PREFIX)}${search}${hash}`;
}

module.exports = {
  DEFAULT_LOCALE_PREFIX,
  LANGUAGE_STORAGE_KEY,
  WEBSITE_LOCALES,
  X_DEFAULT,
  hreflangAlternatePaths,
  isLocalePrefix,
  legacyForwardPath,
  localeByPrefix,
  localeForLanguage,
  localePrefixesFor,
  localeScopeOf,
  localizedPath,
  parsePublicPath,
  splitPath,
  stripLocalePrefix,
};
