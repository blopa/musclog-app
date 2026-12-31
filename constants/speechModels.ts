import type { LocalModelManifest } from '@/constants/localModels';
import type { BaseLanguage } from '@/lang/baseLanguage';

export const SPEECH_MODEL_IDS = ['tiny', 'base', 'small'] as const;
export type SpeechModelId = (typeof SPEECH_MODEL_IDS)[number];

export const SPEECH_LANGUAGES = [
  'en',
  'es',
  'nl',
  'pt',
  'ru',
  'de',
  'fr',
  'it',
  'pl',
  'tr',
  'zh',
] as const satisfies readonly BaseLanguage[];

const WHISPER_REPOSITORY = 'ggerganov/whisper.cpp';
const WHISPER_REVISION = '5359861c739e955e79d9a303bcbc70fb988958b1';
const WHISPER_LICENSE_URL = 'https://github.com/openai/whisper/blob/main/LICENSE';
const WHISPER_MODEL_CARD_URL = 'https://huggingface.co/ggerganov/whisper.cpp';

type WhisperModelSpec = {
  id: SpeechModelId;
  displayName: string;
  path: string;
  bytes: number;
  sha256: string;
  minRamBytes: number;
};

function whisperManifest(spec: WhisperModelSpec): LocalModelManifest {
  return {
    id: `whisper-${spec.id}-q5_1`,
    displayName: spec.displayName,
    vendor: 'OpenAI Whisper',
    repo: WHISPER_REPOSITORY,
    revision: WHISPER_REVISION,
    licenseName: 'MIT License',
    licenseUrl: WHISPER_LICENSE_URL,
    modelCardUrl: WHISPER_MODEL_CARD_URL,
    minRamBytes: spec.minRamBytes,
    contextTokens: 0,
    imageMaxTokens: 0,
    languages: SPEECH_LANGUAGES,
    files: [
      {
        role: 'model',
        path: spec.path,
        bytes: spec.bytes,
        sha256: spec.sha256,
        optional: false,
      },
    ],
  };
}

export const SPEECH_MODELS: Record<SpeechModelId, LocalModelManifest> = {
  tiny: whisperManifest({
    id: 'tiny',
    displayName: 'Whisper Tiny',
    path: 'ggml-tiny-q5_1.bin',
    bytes: 32152673,
    sha256: '818710568da3ca15689e31a743197b520007872ff9576237bda97bd1b469c3d7',
    minRamBytes: 2.0e9,
  }),
  base: whisperManifest({
    id: 'base',
    displayName: 'Whisper Base',
    path: 'ggml-base-q5_1.bin',
    bytes: 59707625,
    sha256: '422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898',
    minRamBytes: 3.0e9,
  }),
  small: whisperManifest({
    id: 'small',
    displayName: 'Whisper Small',
    path: 'ggml-small-q5_1.bin',
    bytes: 190085487,
    sha256: 'ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb',
    minRamBytes: 6.0e9,
  }),
};
