const files = new Map<string, string>();
const dirs = new Set<string>();
export const cacheDirectory = 'storybook://cache/';
export const documentDirectory = 'storybook://documents/';
export const bundleDirectory = 'storybook://bundle/';
export const EncodingType = { UTF8: 'utf8', Base64: 'base64' };
export const FileSystemUploadType = { BINARY_CONTENT: 0, MULTIPART: 1 };
function join(...segments: unknown[]) {
  return segments
    .map((value) =>
      typeof value === 'string' ? value : String((value as { uri?: string })?.uri ?? value)
    )
    .join('/')
    .replace(/([^:])\/{2,}/g, '$1/');
}

export async function getInfoAsync(uri: string) {
  return {
    uri,
    exists: files.has(uri) || dirs.has(uri),
    size: files.get(uri)?.length ?? 0,
    isDirectory: dirs.has(uri),
    modificationTime: 0,
  };
}

export async function readAsStringAsync(uri: string) {
  return files.get(uri) ?? '';
}

export async function writeAsStringAsync(uri: string, text: string) {
  files.set(uri, text);
}

export async function readDirectoryAsync(uri: string) {
  return [...files.keys()]
    .filter((x) => x.startsWith(uri))
    .map((x) => x.slice(uri.length).replace(/^\//, ''));
}

export async function makeDirectoryAsync(uri: string) {
  dirs.add(uri);
}

export async function deleteAsync(uri: string) {
  files.delete(uri);
  dirs.delete(uri);
}

export async function copyAsync({ from, to }: { from: string; to: string }) {
  files.set(to, files.get(from) ?? '');
}

export async function moveAsync({ from, to }: { from: string; to: string }) {
  await copyAsync({ from, to });
  await deleteAsync(from);
}

export async function getFreeDiskStorageAsync() {
  return 1024 * 1024 * 1024;
}

export async function getTotalDiskCapacityAsync() {
  return 1024 * 1024 * 1024;
}

export async function downloadAsync() {
  throw new Error('File downloads disabled in Storybook');
}

export async function uploadAsync() {
  throw new Error('File uploads disabled in Storybook');
}

export function createDownloadResumable() {
  return {
    downloadAsync,
    pauseAsync: async () => undefined,
    resumeAsync: downloadAsync,
    savable: () => ({}),
  };
}

export class File {
  readonly uri: string;
  constructor(...segments: unknown[]) {
    this.uri = join(...segments);
  }
  get exists() {
    return files.has(this.uri);
  }
  get size() {
    return files.get(this.uri)?.length ?? 0;
  }
  get name() {
    return this.uri.split('/').at(-1) ?? '';
  }
  get extension() {
    return this.name.includes('.') ? '.' + this.name.split('.').at(-1) : '';
  }
  create() {
    files.set(this.uri, '');
  }
  write(value: string | Uint8Array) {
    files.set(this.uri, typeof value === 'string' ? value : '');
  }
  async text() {
    return files.get(this.uri) ?? '';
  }
  async base64() {
    return files.get(this.uri) ?? '';
  }
  delete() {
    files.delete(this.uri);
  }
  copy(destination: File) {
    files.set(destination.uri, files.get(this.uri) ?? '');
  }
  move(destination: File) {
    this.copy(destination);
    this.delete();
  }
}
export class Directory {
  readonly uri: string;
  constructor(...segments: unknown[]) {
    this.uri = join(...segments);
  }
  get exists() {
    return dirs.has(this.uri);
  }
  get size() {
    return 0;
  }
  create() {
    dirs.add(this.uri);
  }
  list() {
    return [...files.keys()].filter((uri) => uri.startsWith(this.uri)).map((uri) => new File(uri));
  }
  delete() {
    dirs.delete(this.uri);
  }
  createFile(name: string) {
    const file = new File(this.uri, name);
    file.create();
    return file;
  }
  createDirectory(name: string) {
    const directory = new Directory(this.uri, name);
    directory.create();
    return directory;
  }
}
export const Paths = {
  cache: new Directory(cacheDirectory),
  document: new Directory(documentDirectory),
  bundle: new Directory(bundleDirectory),
};
