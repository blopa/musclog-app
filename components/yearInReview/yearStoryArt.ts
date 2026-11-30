import type { LoggyPoseName } from '@/components/LoggyPose';
import type { PosterGroundName } from '@/constants/loggyPalette';
import type { YearStoryCard } from '@/utils/yearInReview/storyCards';

type StoryArt = {
  ground: PosterGroundName;
  pose: LoggyPoseName | null;
  poseShare: number;
};

export const YEAR_STORY_ART: Record<YearStoryCard['kind'], StoryArt> = {
  intro: { ground: 'yellow', pose: 'wave', poseShare: 0.58 },
  sessions: { ground: 'sky', pose: 'default', poseShare: 0.5 },
  heatmap: { ground: 'paper', pose: null, poseShare: 0.5 },
  streak: { ground: 'coral', pose: 'running', poseShare: 0.46 },
  volume: { ground: 'ink', pose: 'lifting', poseShare: 0.46 },
  topExercises: { ground: 'yellow', pose: 'magnify', poseShare: 0.46 },
  records: { ground: 'sky', pose: 'trophy', poseShare: 0.56 },
  busiestMonth: { ground: 'coral', pose: 'panic', poseShare: 0.44 },
  trainingTime: { ground: 'tan', pose: 'coffee', poseShare: 0.32 },
  nutrition: { ground: 'sky', pose: 'writing', poseShare: 0.5 },
  foodStreak: { ground: 'coral', pose: 'running', poseShare: 0.3 },
  favouriteMeal: { ground: 'yellow', pose: 'eating', poseShare: 0.38 },
  protein: { ground: 'ink', pose: 'drinking', poseShare: 0.38 },
  macros: { ground: 'tan', pose: 'nutrition', poseShare: 0.4 },
  weight: { ground: 'paper', pose: 'thinking', poseShare: 0.5 },
  outro: { ground: 'ink', pose: 'wave', poseShare: 0.38 },
};
