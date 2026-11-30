import ErrorCorrectionLevel from '@zxing/library/cjs/core/qrcode/decoder/ErrorCorrectionLevel';
import QRCodeEncoder from '@zxing/library/cjs/core/qrcode/encoder/Encoder';

export type QrCodeSvgData = {
  size: number;
  path: string;
};

export function qrCodeSvgData(text: string): QrCodeSvgData {
  const matrix = QRCodeEncoder.encode(text, ErrorCorrectionLevel.L).getMatrix();
  const size = matrix.getWidth();
  const modules: string[] = [];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (matrix.get(x, y)) {
        modules.push(`M${x},${y}h1v1h-1z`);
      }
    }
  }

  return { size, path: modules.join('') };
}
