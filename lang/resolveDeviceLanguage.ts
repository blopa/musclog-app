export function resolveDeviceLanguage<Language extends string>(
  locales: readonly { languageTag: string }[],
  supported: readonly Language[],
  fallback: Language
): Language {
  for (const { languageTag } of locales) {
    const tag = /^zh(?:-Hans(?:-|$)|-(?:CN|SG|MY)$)/i.test(languageTag) ? 'zh-CN' : languageTag;
    const match = supported.find((language) => language === tag);
    if (match) {
      return match;
    }
  }

  return fallback;
}
