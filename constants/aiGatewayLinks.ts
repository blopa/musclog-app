export type AiGatewayLink = {
  id: 'openrouter-privacy' | 'openrouter-terms' | 'otari-privacy' | 'otari-terms';
  labelKey:
    | 'common.aiGateways.openrouterPrivacy'
    | 'common.aiGateways.openrouterTerms'
    | 'common.aiGateways.otariPrivacy'
    | 'common.aiGateways.otariTerms';
  url: string;
};

export const AI_GATEWAY_LINKS: readonly AiGatewayLink[] = [
  {
    id: 'openrouter-privacy',
    labelKey: 'common.aiGateways.openrouterPrivacy',
    url: 'https://openrouter.ai/privacy',
  },
  {
    id: 'openrouter-terms',
    labelKey: 'common.aiGateways.openrouterTerms',
    url: 'https://openrouter.ai/terms',
  },
  {
    id: 'otari-privacy',
    labelKey: 'common.aiGateways.otariPrivacy',
    url: 'https://otari.ai/privacy',
  },
  {
    id: 'otari-terms',
    labelKey: 'common.aiGateways.otariTerms',
    url: 'https://otari.ai/terms',
  },
];
