import voiceRouterFile from '@/data/voiceRouterModel.json';

export type LocalModelFileRole = 'model' | 'projector';

export type LocalModelFile = {
  role: LocalModelFileRole;
  path: string;
  bytes: number;
  sha256: string;
  optional: boolean;
};

export type LocalTextSampling = { temperature: number; minP: number; repeatPenalty: number };

export type LocalModelManifest = {
  id: string;
  displayName: string;
  vendor: string;
  repo: string;
  revision: string;
  licenseName: string;
  licenseUrl: string;
  modelCardUrl: string;
  minRamBytes: number;
  contextTokens: number;
  imageMaxTokens: number;
  languages: readonly string[];
  textSampling?: LocalTextSampling;
  files: readonly LocalModelFile[];
};

export const LOCAL_MODEL_MIN_RAM_BYTES = 5.0e9;

export const VOICE_ROUTER_MIN_RAM_BYTES = 3.0e9;

export const LOCAL_TEXT_MODEL_MIN_RAM_BYTES = 7.0e9;

export const LOCAL_MODEL_FREE_SPACE_MARGIN_BYTES = 300 * 1024 * 1024;

export const LOCAL_MODEL_MIRROR_ORIGIN = 'https://models.musclog.app';

export const LFM_VL_450M: LocalModelManifest = {
  id: 'lfm2.5-vl-450m',
  displayName: 'LFM2.5-VL 450M',
  vendor: 'Liquid AI',
  repo: 'LiquidAI/LFM2.5-VL-450M-GGUF',
  revision: '1abed04b6fe71314d8c446a1371c03d7c332266d',
  licenseName: 'LFM Open License v1.0',
  licenseUrl: 'https://www.liquid.ai/lfm-license',
  modelCardUrl: 'https://huggingface.co/LiquidAI/LFM2.5-VL-450M',
  minRamBytes: LOCAL_MODEL_MIN_RAM_BYTES,
  contextTokens: 4096,
  imageMaxTokens: 256,
  languages: ['en', 'ar', 'zh', 'fr', 'de', 'ja', 'ko', 'pt', 'es'],
  textSampling: { temperature: 0.1, minP: 0.15, repeatPenalty: 1.05 },
  files: [
    {
      role: 'model',
      path: 'LFM2.5-VL-450M-Q4_0.gguf',
      bytes: 219311264,
      sha256: '6d2757dd0f0b98aea7dc90477bb5b3a0df1089be85ef92943f8cecb05121ccbf',
      optional: false,
    },
    {
      role: 'projector',
      path: 'mmproj-LFM2.5-VL-450m-Q8_0.gguf',
      bytes: 102815168,
      sha256: 'ebfc428baa37efad8bae93864f914b2634a09009f91ad59f974fe1a1565d8561',
      optional: true,
    },
  ],
};

export const LFM_12B: LocalModelManifest = {
  id: 'lfm2.5-1.2b-instruct',
  displayName: 'LFM2.5 1.2B',
  vendor: 'Liquid AI',
  repo: 'LiquidAI/LFM2.5-1.2B-Instruct-GGUF',
  revision: '8ed288026e23958ad9dfa92d53ed773a8eee7125',
  licenseName: 'LFM Open License v1.0',
  licenseUrl: 'https://www.liquid.ai/lfm-license',
  modelCardUrl: 'https://huggingface.co/LiquidAI/LFM2.5-1.2B-Instruct',
  minRamBytes: LOCAL_TEXT_MODEL_MIN_RAM_BYTES,
  contextTokens: 4096,
  imageMaxTokens: 0,
  languages: ['en', 'ar', 'zh', 'fr', 'de', 'ja', 'ko', 'es'],
  textSampling: { temperature: 0.1, minP: 0.15, repeatPenalty: 1.05 },
  files: [
    {
      role: 'model',
      path: 'LFM2.5-1.2B-Instruct-Q4_0.gguf',
      bytes: 695751488,
      sha256: '2ea801949d760cdf1a2cc04a54262c22c3c0c54f0769d57760c9adeb0e59233f',
      optional: false,
    },
  ],
};

export const VOICE_ROUTER_MODEL: LocalModelManifest = {
  id: 'musclog-voice-router',
  displayName: 'Multilingual E5 small',
  vendor: 'intfloat',
  repo: voiceRouterFile.repository,
  revision: voiceRouterFile.revision,
  licenseName: 'MIT License',
  licenseUrl: 'https://huggingface.co/intfloat/multilingual-e5-small',
  modelCardUrl: 'https://huggingface.co/intfloat/multilingual-e5-small',
  minRamBytes: VOICE_ROUTER_MIN_RAM_BYTES,
  contextTokens: 512,
  imageMaxTokens: 0,
  languages: ['en', 'es', 'fr', 'de', 'it', 'nl', 'pl', 'pt', 'ru', 'tr'],
  files: [
    {
      role: 'model',
      path: voiceRouterFile.file,
      bytes: voiceRouterFile.bytes,
      sha256: voiceRouterFile.sha256,
      optional: false,
    },
  ],
};

export const VOICE_ROUTER_SELECTION = { withProjector: false } as const;

export const LOCAL_MODELS: readonly LocalModelManifest[] = [LFM_VL_450M, LFM_12B];

export const DEFAULT_LOCAL_MODEL = LFM_VL_450M;

export const LOCAL_TEXT_MODEL = LFM_12B;

export const LOCAL_AI_DIRECTORY = 'local-ai';
