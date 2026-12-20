export function downloadUrl(url: string, fileName?: string): void {
  const a = document.createElement('a');
  a.href = url;
  if (fileName) {
    a.download = fileName;
  }

  a.click();
}

export function downloadTextFile(fileName: string, content: string, mimeType: string): void {
  downloadBlob(fileName, new Blob([content], { type: mimeType }));
}

export function downloadBlob(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  downloadUrl(url, fileName);
  URL.revokeObjectURL(url);
}
