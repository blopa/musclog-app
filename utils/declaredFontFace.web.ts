function unquoted(family: string): string {
  return family.replace(/^(["'])(.*)\1$/, '$2');
}

export function loadDeclaredFontFace(family: string): Promise<void> | null {
  if (typeof document === 'undefined' || !document.fonts) {
    return null;
  }

  const declared = [...document.fonts].some((face) => unquoted(face.family) === family);
  if (!declared) {
    return null;
  }

  return document.fonts.load(`1em ${JSON.stringify(family)}`).then(() => undefined);
}
