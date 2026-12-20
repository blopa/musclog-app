export function downloadUrl(url: string, fileName?: string): void {
  const a = document.createElement('a');
  a.href = url;
  if (fileName) {
    a.download = fileName;
  }

  a.click();
}

export function downloadTextFile(fileName: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  downloadUrl(url, fileName);
  URL.revokeObjectURL(url);
}
