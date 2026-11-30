export const COMPETITORS = [
  {
    id: 'strong',
    routeKey: 'alternativesStrong',
    name: 'Strong',
    checkedOn: '2026-11-14',
    sources: [
      'https://apps.apple.com/app/strong/id464254577',
      'https://apps.apple.com/app/strong/id464254577',
    ],
    hasImport: true,
  },
  {
    id: 'hevy',
    routeKey: 'alternativesHevy',
    name: 'Hevy',
    checkedOn: '2026-11-14',
    sources: [
      'https://help.hevyapp.com/hc/en-us/articles/35119778922263-Hevy-Pro-Subscription-How-to-get-Pro-and-What-Does-It-Include',
      'https://help.hevyapp.com/hc/en-us/articles/35119778922263-Hevy-Pro-Subscription-How-to-get-Pro-and-What-Does-It-Include',
      'https://help.hevyapp.com/hc/en-us/articles/35119778922263-Hevy-Pro-Subscription-How-to-get-Pro-and-What-Does-It-Include',
    ],
    hasImport: true,
  },
  {
    id: 'myFitnessPal',
    routeKey: 'alternativesMyFitnessPal',
    name: 'MyFitnessPal',
    checkedOn: '2026-11-14',
    sources: [
      'https://blog.myfitnesspal.com/barcode-scan-moving-to-myfitnesspal-premium/',
      'https://support.myfitnesspal.com/hc/en-us/articles/360032624771-How-to-use-the-Barcode-Scanner',
    ],
    hasImport: false,
  },
] as const;

export type CompetitorId = (typeof COMPETITORS)[number]['id'];
