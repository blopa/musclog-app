import { contextCharsFor, providerPolicyFor, voiceToolLimit } from '../providerPolicy';
import { dataBudgetChars } from '../coachContext/fitBlocks';
import { coachRules } from '../rules/coach';
import { toHostedAiError } from '../hostedAiError';
import { PREMIUM_CONSENT_VERSION } from '../premium/premiumConsent';

describe('providerPolicyFor', () => {
  it('includes recorded consent on hosted requests and leaves legacy requests unmarked', () => {
    const config = { provider: 'hosted', model: 'musclog-hosted' } as const;
    const policy = providerPolicyFor(config);
    expect(policy.requestHeaders?.(config)).not.toHaveProperty('X-Musclog-Consent-Version');
    expect(
      policy.requestHeaders?.({ ...config, hostedConsentVersion: PREMIUM_CONSENT_VERSION })
    ).toHaveProperty('X-Musclog-Consent-Version', String(PREMIUM_CONSENT_VERSION));
  });

  it('tells the person to review consent without retrying a refused hosted request', () => {
    expect(toHostedAiError({ status: 403, error: { code: 'consent_required' } })).toMatchObject({
      hostedKind: 'consentRequired',
      retryable: false,
    });
  });

  it('sends finished-workout cards as one line to every small model and only to them', () => {
    for (const config of [
      { provider: 'local' },
      { provider: 'on-device', engine: 'gguf' },
      { provider: 'on-device', engine: 'apple' },
    ] as const) {
      expect(providerPolicyFor(config).compactWorkoutCards).toBe(true);
    }

    for (const provider of ['openai', 'gemini', 'claude', 'hosted', 'gateway'] as const) {
      expect(providerPolicyFor({ provider }).compactWorkoutCards).toBeUndefined();
    }
  });

  it('asks for voice commands in a native tool-call format only on the downloaded model', () => {
    expect(providerPolicyFor({ provider: 'on-device', engine: 'gguf' }).nativeToolCalls).toBe(true);

    for (const config of [
      { provider: 'on-device', engine: 'apple' },
      { provider: 'local' },
      { provider: 'openai' },
      { provider: 'gemini' },
      { provider: 'claude' },
      { provider: 'hosted' },
      { provider: 'gateway' },
    ] as const) {
      expect(providerPolicyFor(config).nativeToolCalls).toBeUndefined();
    }
  });

  it('never runs the chat review on an on-device engine, and only there', () => {
    for (const config of [
      { provider: 'on-device', engine: 'gguf' },
      { provider: 'on-device', engine: 'apple' },
      { provider: 'on-device', engine: undefined },
    ] as const) {
      expect(providerPolicyFor(config).skipsChatReview).toBe(true);
    }

    for (const provider of ['local', 'openai', 'gemini', 'claude', 'hosted', 'gateway'] as const) {
      expect(providerPolicyFor({ provider }).skipsChatReview).toBeUndefined();
    }
  });

  it('lets only the on-device engines read food names from the food table', () => {
    const onDevice = [
      { provider: 'on-device', engine: 'gguf', textModel: true },
      { provider: 'on-device', engine: 'gguf' },
      { provider: 'on-device', engine: 'apple' },
    ] as const;

    for (const config of onDevice) {
      expect(providerPolicyFor(config).usesFoodTable).toBe(true);
    }

    for (const provider of ['gemini', 'openai', 'claude', 'gateway', 'hosted', 'local'] as const) {
      expect(providerPolicyFor({ provider }).usesFoodTable).toBeFalsy();
    }
  });

  it('corrects a printed label from its text on the on-device engines and a local server only', () => {
    const corrects = [
      { provider: 'on-device', engine: 'gguf', textModel: true },
      { provider: 'on-device', engine: 'gguf' },
      { provider: 'on-device', engine: 'apple' },
      { provider: 'local' },
    ] as const;

    for (const config of corrects) {
      expect(providerPolicyFor(config).correctsLabelFromText).toBe(true);
    }

    for (const provider of ['gemini', 'openai', 'claude', 'gateway', 'hosted'] as const) {
      expect(providerPolicyFor({ provider }).correctsLabelFromText).toBeFalsy();
    }
  });

  it('gives a custom local server and the downloaded model the same small-model rules', () => {
    const local = providerPolicyFor({ provider: 'local' });
    const gguf = providerPolicyFor({ provider: 'on-device', engine: 'gguf' });

    expect(gguf).toMatchObject({
      maxChatHistoryTurns: local.maxChatHistoryTurns,
      structuredReplies: local.structuredReplies,
      runsSamplesSequentially: true,
    });
    expect(local.structuredReplies).toBe('repaired');
    expect(local.chatSampling?.frequency_penalty).toBeGreaterThan(0);
    expect(local.chatSampling?.presence_penalty).toBeGreaterThan(0);
    expect(local.maxChatHistoryTurns).toBeGreaterThan(0);
    expect(gguf.chatSampling).toBeUndefined();
  });

  it('leaves a local server room for app data on top of the full cloud prompt', () => {
    const budget = dataBudgetChars({
      contextChars: contextCharsFor({ provider: 'local' }),
      systemPromptChars: coachRules.budget.cloudFixedPromptChars,
    });

    expect(budget).toBeGreaterThan(coachRules.budget.minDataChars);
  });

  it('rewrites a copied chat reply on the downloaded model only, where it was measured', () => {
    expect(
      providerPolicyFor({ provider: 'on-device', engine: 'gguf' }).regeneratesCopiedChatReply
    ).toBe(true);

    for (const config of [
      { provider: 'on-device', engine: 'apple' },
      { provider: 'on-device', engine: undefined },
      { provider: 'local' },
      { provider: 'openai' },
      { provider: 'gemini' },
      { provider: 'claude' },
      { provider: 'hosted' },
      { provider: 'gateway' },
    ] as const) {
      expect(providerPolicyFor(config).regeneratesCopiedChatReply).toBeUndefined();
    }
  });

  it('skips the insight fact-check rounds on the downloaded model only, where it was measured', () => {
    expect(providerPolicyFor({ provider: 'on-device', engine: 'gguf' }).skipsInsightFactCheck).toBe(
      true
    );

    for (const config of [
      { provider: 'on-device', engine: 'apple' },
      { provider: 'local' },
      { provider: 'openai' },
      { provider: 'gemini' },
      { provider: 'claude' },
      { provider: 'hosted' },
      { provider: 'gateway' },
    ] as const) {
      expect(providerPolicyFor(config).skipsInsightFactCheck).toBeUndefined();
    }
  });

  it("gives Apple's engine only the turn cap (no sampling fields, no repair)", () => {
    for (const engine of ['apple', undefined] as const) {
      const apple = providerPolicyFor({ provider: 'on-device', engine });

      expect(apple.maxChatHistoryTurns).toBe(
        providerPolicyFor({ provider: 'local' }).maxChatHistoryTurns
      );
      expect(apple.chatSampling).toBeUndefined();
      expect(apple.structuredReplies).toBeUndefined();
    }
  });

  it('never repairs or penalises a cloud provider', () => {
    for (const provider of ['openai', 'gemini', 'claude', 'gateway', 'hosted'] as const) {
      const policy = providerPolicyFor({ provider });

      expect(policy.structuredReplies).not.toBe('repaired');
      expect(policy.chatSampling).toBeUndefined();
      expect(policy.maxChatHistoryTurns).toBeUndefined();
    }
  });
});

describe('answersPainWithFixedReply', () => {
  it('is set only on the downloaded model without its text model', () => {
    expect(
      providerPolicyFor({ provider: 'on-device', engine: 'gguf' }).answersPainWithFixedReply
    ).toBe(true);
    expect(
      providerPolicyFor({ provider: 'on-device', engine: 'gguf', textModel: false })
        .answersPainWithFixedReply
    ).toBe(true);

    for (const config of [
      { provider: 'on-device', engine: 'gguf', textModel: true },
      { provider: 'on-device', engine: 'apple' },
      { provider: 'local' },
      { provider: 'openai' },
      { provider: 'hosted' },
    ] as const) {
      expect(providerPolicyFor(config).answersPainWithFixedReply).toBeUndefined();
    }
  });
});

describe('runsSamplesSequentially', () => {
  it('is set for the small model and both on-device engines only', () => {
    expect(providerPolicyFor({ provider: 'local' }).runsSamplesSequentially).toBe(true);
    expect(
      providerPolicyFor({ provider: 'on-device', engine: 'gguf' }).runsSamplesSequentially
    ).toBe(true);
    expect(
      providerPolicyFor({ provider: 'on-device', engine: 'apple' }).runsSamplesSequentially
    ).toBe(true);
    expect(providerPolicyFor({ provider: 'openai' }).runsSamplesSequentially).toBeUndefined();
    expect(providerPolicyFor({ provider: 'hosted' }).runsSamplesSequentially).toBeUndefined();
  });
});

describe('what a provider does with a structured reply', () => {
  it('trusts the schema of the cloud providers that enforce it', () => {
    for (const provider of ['openai', 'gemini', 'claude', 'hosted'] as const) {
      expect(providerPolicyFor({ provider }).structuredReplies).toBe('enforced');
    }
  });

  it('checks and repairs what a small model writes', () => {
    expect(providerPolicyFor({ provider: 'local' }).structuredReplies).toBe('repaired');
    expect(providerPolicyFor({ provider: 'on-device', engine: 'gguf' }).structuredReplies).toBe(
      'repaired'
    );
  });

  it('leaves the free tier and Apple’s engine as they are', () => {
    expect(providerPolicyFor({ provider: 'gateway' }).structuredReplies).toBeUndefined();
    expect(
      providerPolicyFor({ provider: 'on-device', engine: 'apple' }).structuredReplies
    ).toBeUndefined();
  });
});

describe('what only the on-device engines and a custom server do differently', () => {
  const onDevice = [
    providerPolicyFor({ provider: 'on-device', engine: 'gguf' }),
    providerPolicyFor({ provider: 'on-device', engine: 'apple' }),
  ];

  it('skips the first look at a meal, and estimates foods by label, on both on-device engines', () => {
    for (const policy of onDevice) {
      expect(policy.skipsMealFirstLook).toBe(true);
      expect(policy.estimatesFoodsFromLabels).toBe(true);
      expect(policy.structuredFailureIsNoAnswer).toBe(true);
    }
  });

  it('leaves a custom local server and the cloud providers on the full pipeline', () => {
    for (const provider of ['local', 'openai', 'gemini', 'claude', 'gateway', 'hosted'] as const) {
      const policy = providerPolicyFor({ provider });

      expect(policy.skipsMealFirstLook).toBeUndefined();
      expect(policy.estimatesFoodsFromLabels).toBeUndefined();
      expect(policy.structuredFailureIsNoAnswer).toBeUndefined();
    }
  });

  it('keeps a custom server’s partial structured reply and no other provider’s', () => {
    expect(providerPolicyFor({ provider: 'local' }).keepsPartialStructuredReply).toBe(true);
    expect(
      providerPolicyFor({ provider: 'on-device', engine: 'gguf' }).keepsPartialStructuredReply
    ).toBeUndefined();
    expect(providerPolicyFor({ provider: 'openai' }).keepsPartialStructuredReply).toBeUndefined();
  });
});

describe('maxVoiceTools', () => {
  it('limits the 450M to three tools and the 450M with its text model to five', () => {
    expect(providerPolicyFor({ provider: 'on-device', engine: 'gguf' }).maxVoiceTools).toBe(3);
    expect(
      providerPolicyFor({ provider: 'on-device', engine: 'gguf', textModel: true }).maxVoiceTools
    ).toBe(5);
  });

  it('names the text model as the native voice payload only with the text model installed', () => {
    expect(
      providerPolicyFor({ provider: 'on-device', engine: 'gguf', textModel: true }).nativeVoiceModel
    ).toBe('text');
    expect(
      providerPolicyFor({ provider: 'on-device', engine: 'gguf' }).nativeVoiceModel
    ).toBeUndefined();
    expect(
      providerPolicyFor({ provider: 'on-device', engine: 'apple' }).nativeVoiceModel
    ).toBeUndefined();
    expect(providerPolicyFor({ provider: 'local' }).nativeVoiceModel).toBeUndefined();
    for (const provider of ['hosted', 'gateway', 'gemini', 'openai', 'claude'] as const) {
      expect(providerPolicyFor({ provider }).nativeVoiceModel).toBeUndefined();
    }
  });

  it('limits Apple and a custom local server to five tools', () => {
    expect(providerPolicyFor({ provider: 'on-device', engine: 'apple' }).maxVoiceTools).toBe(5);
    expect(providerPolicyFor({ provider: 'local' }).maxVoiceTools).toBe(5);
  });

  it('leaves cloud providers unlimited', () => {
    for (const provider of ['hosted', 'gateway', 'gemini', 'openai', 'claude'] as const) {
      expect(providerPolicyFor({ provider }).maxVoiceTools).toBeUndefined();
    }
  });
});

describe('the voice router on the downloaded model', () => {
  it('routes voice with the router and keeps every other rule of the model it runs beside', () => {
    for (const textModel of [undefined, true] as const) {
      const base = providerPolicyFor({ provider: 'on-device', engine: 'gguf', textModel });
      const routed = providerPolicyFor({
        provider: 'on-device',
        engine: 'gguf',
        textModel,
        voiceRouter: true,
      });
      const { routesVoiceWithRouter, ...rest } = routed;

      expect(routesVoiceWithRouter).toBe(true);
      expect(rest).toEqual(base);
      expect(voiceToolLimit(routed)).toBeUndefined();
    }
  });

  it('keeps the tool limit of the model without the router', () => {
    const base = providerPolicyFor({ provider: 'on-device', engine: 'gguf' });
    const withText = providerPolicyFor({ provider: 'on-device', engine: 'gguf', textModel: true });

    expect(base.routesVoiceWithRouter).toBeUndefined();
    expect(voiceToolLimit(base)).toBe(3);
    expect(voiceToolLimit(withText)).toBe(5);
  });

  it('does not route voice on Apple’s engine even when the router is set', () => {
    expect(
      providerPolicyFor({ provider: 'on-device', engine: 'apple', voiceRouter: true })
        .routesVoiceWithRouter
    ).toBeUndefined();
  });

  it('reviews a shorter period only on the phone', () => {
    expect(providerPolicyFor({ provider: 'on-device', engine: 'gguf' }).reviewsShortPeriods).toBe(
      true
    );
    expect(providerPolicyFor({ provider: 'on-device', engine: 'apple' }).reviewsShortPeriods).toBe(
      true
    );
    expect(providerPolicyFor({ provider: 'local' }).reviewsShortPeriods).toBeUndefined();
  });
});
