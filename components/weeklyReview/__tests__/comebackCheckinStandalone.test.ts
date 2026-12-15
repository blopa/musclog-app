import { readFileSync } from 'fs';
import { join } from 'path';

const read = (path: string) => readFileSync(join(__dirname, '../../..', path), 'utf8');
const flat = (text: string) => text.replace(/\s+/g, ' ');

describe('comeback check-in under a nutrition focus', () => {
  const screen = flat(read('app/app/(tabs)/weekly-review.tsx'));
  const training = flat(read('components/weeklyReview/TrainingReviewSection.tsx'));

  it('renders the shared check-in on its own when the training half is hidden', () => {
    expect(screen).toContain('!showTraining && !data.training.decision');
    expect(screen).not.toContain('data.training.canDecide');
    expect(screen).toContain('data.training.comebackCheckin');
    expect(screen).toContain('<ComebackCheckinPrompt');
    expect(screen).toContain('onAnswer={answerComebackCheckin}');
  });

  it('uses the same component inside the training section, whether or not they have trained', () => {
    expect(training).toContain('<ComebackCheckinPrompt');
    expect(training).toContain('!decided && training.comebackCheckin');
    expect(training).not.toContain('FEEL_LABEL_KEYS');
  });
});
