export const ON_DEVICE_ENGINE_CHOICES = ['auto', 'apple', 'gguf'] as const;

export type OnDeviceEngineChoice = (typeof ON_DEVICE_ENGINE_CHOICES)[number];

export type OnDeviceEngine = 'apple' | 'gguf';

export function parseOnDeviceEngineChoice(raw: string): OnDeviceEngineChoice {
  return (ON_DEVICE_ENGINE_CHOICES as readonly string[]).includes(raw)
    ? (raw as OnDeviceEngineChoice)
    : 'auto';
}

export function resolveOnDeviceEngine(
  choice: OnDeviceEngineChoice,
  platform: string
): OnDeviceEngine {
  if (choice === 'gguf') {
    return 'gguf';
  }

  return platform === 'ios' ? 'apple' : 'gguf';
}

export const ON_DEVICE_CONTEXT_CHARS: Record<OnDeviceEngine, number> = {
  apple: 4500,
  gguf: 8000,
};

export type OnDeviceCapabilities = {
  engine: OnDeviceEngine;
  vision: boolean;
  textModel: boolean;
  voiceRouter: boolean;
  contextChars: number;
};

export function onDeviceCapabilities(
  engine: OnDeviceEngine,
  projectorInstalled: boolean,
  textModelInstalled: boolean = false,
  voiceRouterInstalled: boolean = false
): OnDeviceCapabilities {
  return {
    engine,
    vision: engine === 'gguf' && projectorInstalled,
    textModel: engine === 'gguf' && textModelInstalled,
    voiceRouter: engine === 'gguf' && voiceRouterInstalled,
    contextChars: ON_DEVICE_CONTEXT_CHARS[engine],
  };
}
