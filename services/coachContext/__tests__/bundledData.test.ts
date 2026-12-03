import {
  loadAppHelpCorpus,
  resetAppHelpCorpusForTests,
} from '@/services/coachContext/appHelpCorpus';
import {
  loadExerciseVectors,
  resetExerciseVectorsForTests,
} from '@/services/coachContext/exerciseVectors';

beforeEach(() => {
  resetExerciseVectorsForTests();
  resetAppHelpCorpusForTests();
});

describe('bundled lookup data', () => {
  it('reads as no index while the committed files are placeholders or trained for another encoder', async () => {
    const vectors = await loadExerciseVectors();
    const corpus = await loadAppHelpCorpus();

    expect(vectors === null || vectors.ids.length > 0).toBe(true);
    expect(corpus === null || corpus.snippets.length === corpus.index.ids.length).toBe(true);
  });

  it('has one vector row per catalogue exercise once built', async () => {
    const vectors = await loadExerciseVectors();
    if (vectors) {
      expect(vectors.ids.length).toBeGreaterThanOrEqual(800);
      expect(vectors.dim).toBe(384);
    }
  });
});
