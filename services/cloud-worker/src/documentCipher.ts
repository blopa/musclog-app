import { deflateRawSync, inflateRawSync } from 'node:zlib';

const IV_BYTES = 12;
const KEY_PURPOSE = 'musclog-cloud-documents-v1';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export interface DocumentAddress {
  kind: string;
  key: string;
}

async function deriveAccountKey(secret: string, accountId: string): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', encoder.encode(secret), 'HKDF', false, [
    'deriveKey',
  ]);

  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: encoder.encode(accountId),
      info: encoder.encode(KEY_PURPOSE),
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export class DocumentCipher {
  private accountKey: Promise<CryptoKey> | null = null;

  constructor(
    private readonly secret: string,
    private readonly accountId: string
  ) {}

  async seal(address: DocumentAddress, content: unknown): Promise<Uint8Array<ArrayBuffer>> {
    const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
    const sealed = await crypto.subtle.encrypt(
      this.algorithm(address, iv),
      await this.key(),
      deflateRawSync(encoder.encode(JSON.stringify(content)))
    );
    const body = new Uint8Array(IV_BYTES + sealed.byteLength);
    body.set(iv);
    body.set(new Uint8Array(sealed), IV_BYTES);

    return body;
  }

  async openText(address: DocumentAddress, body: Uint8Array<ArrayBuffer>): Promise<string> {
    const packed = await crypto.subtle.decrypt(
      this.algorithm(address, body.subarray(0, IV_BYTES)),
      await this.key(),
      body.subarray(IV_BYTES)
    );

    return decoder.decode(inflateRawSync(new Uint8Array(packed)));
  }

  async open<T>(address: DocumentAddress, body: Uint8Array<ArrayBuffer>): Promise<T> {
    return JSON.parse(await this.openText(address, body)) as T;
  }

  private key(): Promise<CryptoKey> {
    this.accountKey ??= deriveAccountKey(this.secret, this.accountId);
    return this.accountKey;
  }

  private algorithm({ kind, key }: DocumentAddress, iv: Uint8Array<ArrayBuffer>) {
    const additionalData = encoder.encode(JSON.stringify([this.accountId, kind, key]));
    return { name: 'AES-GCM', iv, additionalData };
  }
}
