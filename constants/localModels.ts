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
  languages: ['en', 'es', 'fr', 'de', 'it', 'nl', 'pl', 'pt', 'ru', 'tr'], // TODO: add chinese later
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

export const TEXT_READER_IDS = ['large', 'small'] as const;

export type TextReaderId = (typeof TEXT_READER_IDS)[number];

export const TEXT_READER_MODELS: Record<TextReaderId, LocalModelManifest> = {
  large: {
    id: 'pp-ocrv6',
    displayName: 'PP-OCRv6',
    vendor: 'PaddleOCR',
    repo: 'Jubinganga/musclog-text-reader',
    revision: '4e322d5dd3f7bce7eaadbf3394836dbf75bbd81a',
    licenseName: 'Apache License 2.0',
    licenseUrl: 'https://www.apache.org/licenses/LICENSE-2.0',
    modelCardUrl: 'https://huggingface.co/Jubinganga/musclog-text-reader',
    minRamBytes: 0,
    contextTokens: 0,
    imageMaxTokens: 0,
    languages: ['en', 'es', 'nl', 'pt', 'ru', 'de', 'fr', 'it', 'pl', 'tr'], // TODO: add chinese later
    files: [
      {
        role: 'model',
        path: 'PP-OCRv6_small_det_infer.onnx',
        bytes: 9880512,
        sha256: 'd73e0058b7a8086bbd57f3d10b8bcd4ff95363f67e06e2762b5e814fe9c9410e',
        optional: false,
      },
      {
        role: 'model',
        path: 'PP-OCRv6_small_rec_infer.onnx',
        bytes: 21159378,
        sha256: '5435fd747c9e0efe15a96d0b378d5bd157e9492ed8fd80edf08f30d02fa24634',
        optional: false,
      },
      {
        role: 'model',
        path: 'ch_ppocr_mobile_v2.0_cls_infer.onnx',
        bytes: 578966,
        sha256: '491843a3c65de46295864c6815e41127eaa812c4dac1e19c6850ec49da9d3640',
        optional: false,
      },
      {
        role: 'model',
        path: 'ppocrv6_small_keys.txt',
        bytes: 74947,
        sha256: 'b5f2bfe2bdd9448429e3e82b51c789775d9b42f2403d082b00662eb77e401c5d',
        optional: false,
      },
      {
        role: 'model',
        path: 'eslav_PP-OCRv5_mobile_rec_infer.onnx',
        bytes: 7887627,
        sha256: 'b3018ef2b09a0250b6e0c8e871c927098363e5fd4df890cc68e8358eb0aaf1bd',
        optional: false,
      },
      {
        role: 'model',
        path: 'eslav_keys.txt',
        bytes: 1663,
        sha256: '3e95f1581557162870cacdba5af91a4c6be2890710d395b0c3c7578e7ee5e6eb',
        optional: false,
      },
    ],
  },
  small: {
    id: 'pp-ocrv4',
    displayName: 'PP-OCRv4',
    vendor: 'PaddleOCR',
    repo: 'Jubinganga/musclog-text-reader',
    revision: 'ddf8a0922c6aca34807d71433ac659d88f5d0496',
    licenseName: 'Apache License 2.0',
    licenseUrl: 'https://www.apache.org/licenses/LICENSE-2.0',
    modelCardUrl: 'https://huggingface.co/Jubinganga/musclog-text-reader',
    minRamBytes: 0,
    contextTokens: 0,
    imageMaxTokens: 0,
    languages: ['en', 'es', 'nl', 'pt', 'de', 'fr', 'it', 'pl', 'tr'],
    files: [
      {
        role: 'model',
        path: 'ch_PP-OCRv4_det_infer.onnx',
        bytes: 4745517,
        sha256: '30a86f5731181461d08021402766601e4302a9b9b9666be8aff402696339cdff',
        optional: false,
      },
      {
        role: 'model',
        path: 'ch_PP-OCRv4_rec_infer.onnx',
        bytes: 10822323,
        sha256: '06b3e6af6c59a1ba5d53790ed8c2e4b2de389870b6cf5a97f349f3412cb269c0',
        optional: false,
      },
      {
        role: 'model',
        path: 'ch_ppocr_mobile_v2.0_cls_infer.onnx',
        bytes: 578966,
        sha256: '491843a3c65de46295864c6815e41127eaa812c4dac1e19c6850ec49da9d3640',
        optional: false,
      },
      {
        role: 'model',
        path: 'ppocr_keys_v1.txt',
        bytes: 26249,
        sha256: '28b2362ad4ab2dc38769aa72feb535e3a9ddb3fd2a7585a05920e6393b1dc7f7',
        optional: false,
      },
    ],
  },
};

export const VOICE_ROUTER_SELECTION = { withProjector: false } as const;

export const LOCAL_MODELS: readonly LocalModelManifest[] = [LFM_VL_450M, LFM_12B];

export const DEFAULT_LOCAL_MODEL = LFM_VL_450M;

export const LOCAL_TEXT_MODEL = LFM_12B;

export const LOCAL_AI_DIRECTORY = 'local-ai';
