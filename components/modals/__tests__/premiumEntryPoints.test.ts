import { readFileSync } from 'fs';
import { join } from 'path';

const ROOT = join(__dirname, '..', '..', '..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

const NOT_CONFIGURED = read('components/modals/AINotConfiguredModal.tsx');
const SETTINGS = read('components/modals/AISettingsModal.tsx');
const PROVIDER = read('app/app/onboarding/ai-provider.tsx');
const CHAT = read('app/app/onboarding/ai-chat.tsx');
const MUSCLOG_API = read('app/app/onboarding/musclog-api.tsx');

describe('AINotConfiguredModal Premium row', () => {
  it('reads usePremium and gates the Premium button on enabled', () => {
    expect(NOT_CONFIGURED).toContain("import { usePremium } from '@/hooks/usePremium'");
    expect(NOT_CONFIGURED).toContain('const premium = usePremium();');
    expect(NOT_CONFIGURED).toMatch(
      /const premiumButton = premium\.enabled \? \([\s\S]*?ai\.notConfiguredModal\.premium[\s\S]*?\) : null;/
    );
  });

  it('places the Premium button above the open-settings action and opens PremiumModal as a child', () => {
    const premiumIndex = NOT_CONFIGURED.indexOf('{premiumButton}\n      {settingsFooter}');
    expect(premiumIndex).toBeGreaterThan(-1);
    expect(NOT_CONFIGURED).toContain("'ai.notConfiguredModal.openSettings'");
    expect(NOT_CONFIGURED).toContain('<PremiumModal visible={premiumVisible}');
    expect(NOT_CONFIGURED).toContain('useSubModalVisibility(visible)');
  });

  it('keeps the original footer when Premium is disabled', () => {
    expect(NOT_CONFIGURED).toContain('label={t(\'common.close\')} variant="accent"');
  });
});

describe('AISettingsModal Premium entry', () => {
  it('puts PremiumCard above the free tier section', () => {
    const card = SETTINGS.indexOf('<PremiumCard onPress={() => setPremiumVisible(true)} />');
    const freeTier = SETTINGS.indexOf("t('settings.aiSettings.musclogFreeTier.sectionTitle')");
    expect(card).toBeGreaterThan(-1);
    expect(card).toBeLessThan(freeTier);
  });

  it('shows the active note only when Premium is on, active and the hosted switch is on', () => {
    expect(SETTINGS).toMatch(
      /const isMusclogIronActive =\s*premium\.enabled &&\s*premium\.view\.phase === 'active' &&\s*premium\.useHostedAi;/
    );
    expect(SETTINGS).toMatch(/\{isMusclogIronActive \?/);
    expect(SETTINGS).toContain("t('settings.aiSettings.premium.activeNote')");
  });

  it('renders PremiumModal inside the modal tree', () => {
    expect(SETTINGS).toContain('<PremiumModal visible={premiumVisible}');
  });
});

describe('ai-provider Premium option', () => {
  it('lists Premium only when enabled and never selects a provider for it', () => {
    expect(PROVIDER).toMatch(
      /\{premium\.enabled \? \(\s*<ListRow[\s\S]*?aiOnboarding\.provider\.premiumTitle[\s\S]*?setPremiumVisible\(true\)[\s\S]*?\) : null\}/
    );
    const premiumBlock = PROVIDER.slice(
      PROVIDER.indexOf('premium.enabled ? ('),
      PROVIDER.indexOf('aiOnboarding.provider.premiumTitle')
    );
    expect(premiumBlock).not.toContain('choose(');
    expect(premiumBlock).not.toContain('skipMusclogApi');
  });

  it('opens PremiumModal and leaves the save path unchanged', () => {
    expect(PROVIDER).toContain('<PremiumModal visible={premiumVisible}');
    expect(PROVIDER).toContain('const premium = usePremium();');
  });
});

describe('AI-setup chat recovery actions', () => {
  it('handles renewPremium and restorePremium by opening PremiumModal', () => {
    expect(CHAT).toMatch(
      /case 'renewPremium':\s*case 'restorePremium':\s*setPremiumVisible\(true\);/
    );
    expect(CHAT).toContain('<PremiumModal visible={premiumVisible}');
  });
});

describe('onboarding AI choice screen', () => {
  it('feeds usePremium and isMusclogGatewayAvailable into availableAiChoices', () => {
    expect(MUSCLOG_API).toContain("import { usePremium } from '@/hooks/usePremium'");
    expect(MUSCLOG_API).toContain(
      "import { isMusclogGatewayAvailable } from '@/utils/musclogGatewayAvailability'"
    );
    expect(MUSCLOG_API).toMatch(
      /availableAiChoices\(\{\s*premiumEnabled: premium\.enabled,\s*freeTierAvailable: fixture\?\.freeTierAvailable \?\? isMusclogGatewayAvailable\(\),?\s*\}\)/
    );
  });

  it('gates free-tier activation behind AiProviderConsentModal via useAiConsentGate', () => {
    expect(MUSCLOG_API).toContain("import { useAiConsentGate } from '@/hooks/useAiConsentGate'");
    expect(MUSCLOG_API).toContain('const consent = useAiConsentGate();');
    expect(MUSCLOG_API).toContain('<AiProviderConsentModal');
  });

  it('turns the free tier on only from the free choice after consent', () => {
    expect(MUSCLOG_API.match(/SettingsService\.set\(SETTINGS\.useMusclogFreeTier,/g)).toHaveLength(
      1
    );
    expect(MUSCLOG_API).toContain(
      'SettingsService.set(SETTINGS.useMusclogFreeTier, enableFreeTier)'
    );
    expect(MUSCLOG_API.match(/finish\(true\)/g)).toHaveLength(1);
    expect(MUSCLOG_API).toMatch(
      /case 'free':\s*inBackground\(\s*consent\.request\('gateway',[\s\S]*?finish\(true\)/
    );
  });

  it('opens PremiumModal as a child', () => {
    expect(MUSCLOG_API).toContain('<PremiumModal visible={premiumVisible}');
  });
});
