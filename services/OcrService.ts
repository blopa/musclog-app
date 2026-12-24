export interface OcrResult {
  text: string;
  confidence?: number;
  blocks?: OcrBlock[];
  processingTimeMs?: number;
  failed?: boolean;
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

export function getAvailableLanguages(): Promise<string[]> {
  throw new Error('Not implemented - use platform-specific implementation');
}

export async function initializeOcr(language?: string): Promise<void> {
  throw new Error('Not implemented - use platform-specific implementation');
}

export async function terminateOcr(): Promise<void> {
  throw new Error('Not implemented - use platform-specific implementation');
}
