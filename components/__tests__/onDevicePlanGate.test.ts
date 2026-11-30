import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const source = (file: string) =>
  readFileSync(join(process.cwd(), file), 'utf8').replace(/\s+/g, ' ');

describe('plan generation and AI on the phone', () => {
  // The plan prompt lists the whole exercise catalogue, several times an on-device model's context
  // window, so the request can only fail ("Context is full"). The coach chips are gated the same way.
  it('offers "Generate with AI" only to an AI that can write a plan', () => {
    const screen = source('app/app/(tabs)/workout/workouts.tsx');

    expect(screen).toMatch(
      /canGenerateWithAi = isAiConfigured && !intentionNeedsCloudAi\( ?GENERATE_MY_WORKOUTS,/
    );
    expect(screen).toContain('isAiEnabled={canGenerateWithAi}');
  });
});
