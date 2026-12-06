export interface CcmDecipher {
  setAuthTag(tag: Uint8Array): void;
  setAAD(aad: Uint8Array, options?: unknown): void;
  update(data: Uint8Array): Uint8Array;
  final(): Uint8Array;
}

export function createDecipheriv(
  _algorithm: string,
  _key: Uint8Array,
  _iv: Uint8Array,
  _options?: unknown
): CcmDecipher {
  throw new Error('AES-CCM is not available in this build');
}
