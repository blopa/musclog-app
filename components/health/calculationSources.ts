type CalculationSource = {
  cite: string;
  title: string;
  url: string;
};

type CalculationSourceTopic = {
  id: string;
  titleKey: string;
  sources: CalculationSource[];
};

const pubmed = (id: number) => `https://pubmed.ncbi.nlm.nih.gov/${id}/`;

export const CALCULATION_SOURCE_TOPICS: CalculationSourceTopic[] = [
  {
    id: 'energy',
    titleKey: 'common.sources.topics.energy',
    sources: [
      {
        cite: 'Mifflin et al., Am J Clin Nutr, 1990',
        title: 'A new predictive equation for resting energy expenditure in healthy individuals',
        url: pubmed(2305711),
      },
      {
        cite: 'Cunningham, Am J Clin Nutr, 1991',
        title:
          'Body composition as a determinant of energy expenditure: a synthetic review and a proposed general prediction equation',
        url: pubmed(1957828),
      },
      {
        cite: 'Hall et al., Lancet, 2011',
        title: 'Quantification of the effect of energy imbalance on bodyweight',
        url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3880593/',
      },
    ],
  },
  {
    id: 'weight_change',
    titleKey: 'common.sources.topics.weightChange',
    sources: [
      {
        cite: 'Hall, Int J Obes, 2008',
        title: 'What is the required energy deficit per unit weight loss?',
        url: pubmed(17848938),
      },
      {
        cite: 'Hall, Br J Nutr, 2007',
        title: 'Body fat and fat-free mass inter-relationships: Forbes’s theory revisited',
        url: pubmed(17367567),
      },
      {
        cite: 'Garthe et al., Int J Sport Nutr Exerc Metab, 2011',
        title:
          'Effect of two different weight-loss rates on body composition and strength and power-related performance in elite athletes',
        url: pubmed(21558571),
      },
      {
        cite: 'Iraki et al., Sports, 2019',
        title: 'Nutrition recommendations for bodybuilders in the off-season',
        url: pubmed(31247944),
      },
    ],
  },
  {
    id: 'macros',
    titleKey: 'common.sources.topics.macros',
    sources: [
      {
        cite: 'Institute of Medicine, 2005',
        title: 'Dietary Reference Intakes for energy, carbohydrate, fiber, fat and protein',
        url: 'https://doi.org/10.17226/10490',
      },
      {
        cite: 'Jäger et al., J Int Soc Sports Nutr, 2017',
        title: 'International Society of Sports Nutrition position stand: protein and exercise',
        url: pubmed(28642676),
      },
      {
        cite: 'Thomas et al., Med Sci Sports Exerc, 2016',
        title: 'Nutrition and athletic performance',
        url: pubmed(26891166),
      },
      {
        cite: 'Helms et al., J Int Soc Sports Nutr, 2014',
        title:
          'Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation',
        url: pubmed(24864135),
      },
    ],
  },
  {
    id: 'body_composition',
    titleKey: 'common.sources.topics.bodyComposition',
    sources: [
      {
        cite: 'World Health Organization',
        title: 'Obesity and overweight (body mass index)',
        url: 'https://www.who.int/news-room/fact-sheets/detail/obesity-and-overweight',
      },
      {
        cite: 'Kouri et al., Clin J Sport Med, 1995',
        title: 'Fat-free mass index in users and nonusers of anabolic-androgenic steroids',
        url: pubmed(7496846),
      },
    ],
  },
  {
    id: 'one_rep_max',
    titleKey: 'common.sources.topics.oneRepMax',
    sources: [
      {
        cite: 'LeSuer et al., J Strength Cond Res, 1997',
        title:
          'The accuracy of prediction equations for estimating 1-RM performance in the bench press, squat, and deadlift',
        url: 'https://doi.org/10.1519/00124278-199711000-00001',
      },
    ],
  },
  {
    id: 'daily_burn',
    titleKey: 'common.sources.topics.dailyBurn',
    sources: [
      {
        cite: 'Zitting et al., Curr Biol, 2018',
        title: 'Human resting energy expenditure varies with circadian phase',
        url: pubmed(30416064),
      },
    ],
  },
];
