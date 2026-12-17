import { readFileSync } from 'fs';
import { join } from 'path';

const source = readFileSync(join(__dirname, '..', 'PastWorkoutDetailModal.tsx'), 'utf8');

describe('PastWorkoutDetailModal save callbacks', () => {
  it('rethrows metadata save errors so the editor stays open', () => {
    expect(source).toMatch(
      /Failed to save workout metadata:[\s\S]*?showSnackbar\('error',[\s\S]*?throw err/
    );
  });

  it('rethrows set save errors so the editor stays open', () => {
    expect(source).toMatch(
      /PastWorkoutDetailModal\.saveEditedSets', \{ showSnackbar: false \}\);\s*throw err/
    );
  });

  it('includes cardio activity and distance in manual Health Connect exports', () => {
    expect(source).toMatch(
      /workoutType:\s*log\.type\s*\?\?\s*undefined,[\s\S]*?activity:\s*log\.activity[\s\S]*?distanceM:\s*log\.distanceM/
    );
  });

  it('guards duplicate Health Connect writes and updates the synced state', () => {
    expect(source).toMatch(/if\s*\([^)]*isSavingToHCRef\.current\)\s*\{?\s*return/);
    expect(source).toMatch(/if\s*\(log\.externalId\)\s*\{[\s\S]*?setExternalId\(log\.externalId\)/);
    expect(source).toMatch(/setExternalId\(hcRecordId\)/);
  });
});
