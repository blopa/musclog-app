export interface OcrResult {
  text: string;
  confidence?: number;
  blocks?: OcrBlock[];
  processingTimeMs?: number;
}

export interface OcrBlock {
  text: string;
  confidence?: number;
  frame?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  lines?: OcrLine[];
}

export interface OcrLine {
  text: string;
  confidence?: number;
  frame?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  elements?: OcrElement[];
}

export interface OcrElement {
  text: string;
  confidence?: number;
  frame?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export function recognizeText(imageUri: string, language?: string): Promise<OcrResult> {
  throw new Error('Not implemented - use platform-specific implementation');
}
