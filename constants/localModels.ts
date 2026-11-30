/**
 * The downloadable on-device models: pure data, read by the download services, the device gate and
 * the screens that show their size and license. Nothing here talks to the network.
 *
 * Two write text. `DEFAULT_LOCAL_MODEL` (LFM2.5-VL 450M) is the one on-device AI needs: it reads
 * photos and answers everything else. `LOCAL_TEXT_MODEL` (LFM2.5 1.2B) is an optional second
 * download, offered only in AI settings: once it is installed, every request WITHOUT a photo goes to
 * it and photos stay on the 450M (`services/localModels/llamaRuntime.ts` decides, per request).
 *
 * A third, `VOICE_ROUTER_MODEL`, writes nothing: it is a sentence encoder that turns a spoken command
 * into numbers, which a linear layer shipped with the app (`data/voiceRouterHead.json`) reads to
 * pick the voice tool. Musclog trains that layer (`tiny-decision-model/`) and publishes the encoder
 * file; `data/voiceRouterModel.json` says where, and until it names a revision the app offers no
 * download.
 *
 * The files are fetched from a PINNED Hugging Face revision (a commit, never `main`) and checked
 * against the SHA-256 below before a model is ever opened, so an upstream change or a corrupt
 * download fails closed. `bytes` and `sha256` are the LFS size and object id the Hugging Face API
 * gives for that revision; `utils/localModels/__tests__/manifest.test.ts` pins the shape.
 *
 * The text models are by Liquid AI under the LFM Open License v1.0: free for commercial use below
 * US$10M annual revenue, notices travel with any redistribution (docs/ON_DEVICE_AI_PLAN.md §10).
 * Musclog does not redistribute them; the phone downloads them from Hugging Face. The router's
 * encoder is intfloat's multilingual-e5-small under the MIT license, converted to GGUF.
 */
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

export const LOCAL_TEXT_MODEL_MIN_RAM_BYTES = 7.0e9;

export const LOCAL_MODEL_FREE_SPACE_MARGIN_BYTES = 300 * 1024 * 1024;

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
  minRamBytes: LOCAL_MODEL_MIN_RAM_BYTES,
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

export const LOCAL_MODELS: readonly LocalModelManifest[] = [LFM_VL_450M, LFM_12B];

export const DEFAULT_LOCAL_MODEL = LFM_VL_450M;

export const LOCAL_TEXT_MODEL = LFM_12B;

export const LOCAL_AI_DIRECTORY = 'local-ai';
