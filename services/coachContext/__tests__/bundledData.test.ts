import appHelpSnippets from '@/coach-context-model/data/appHelpSnippets.json';
import exercisesData from '@/data/exercisesData.json';
import { appHelpCorpus, exerciseVectors } from '@/services/coachContext/bundledData';

beforeEach(() => {
  exerciseVectors.setForTests(undefined);
  appHelpCorpus.setForTests(undefined);
});

describe('bundled lookup data', () => {
  it('ships one exercise vector per catalogue exercise, built for the current encoder', () => {
    const vectors = exerciseVectors.get();

    expect(vectors?.ids.length).toBe(exercisesData.length);
    expect(vectors?.dim).toBe(384);
  });

  it('ships every app help snippet with its vector, built for the current encoder', () => {
    const corpus = appHelpCorpus.get();

    expect(corpus?.snippets.length).toBe(appHelpSnippets.snippets.length);
    expect(corpus?.index.ids).toEqual(appHelpSnippets.snippets.map((snippet) => snippet.id));
  });
});
