export const toFileUri = (path: string) => (path.startsWith('file://') ? path : `file://${path}`);
