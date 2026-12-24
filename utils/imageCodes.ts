export type ImageCodes = {
  productBarcode: string | null;
  qrTexts: string[];
};

type ReadCode = {
  value: string | null | undefined;
  isProduct: boolean;
  isQr: boolean;
};

export function isQrCodeType(type: string): boolean {
  return type === 'qr' || type === 'qr_code';
}

export function toImageCodes(codes: readonly ReadCode[]): ImageCodes {
  const readable = codes.filter((code) => code.value != null && code.value.trim() !== '');
  const productBarcode = readable.find((code) => code.isProduct)?.value ?? null;
  const qrTexts = readable.filter((code) => code.isQr).map((code) => code.value as string);

  return { productBarcode, qrTexts };
}
