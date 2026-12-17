import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..', '..');
const foodScreenSource = readFileSync(
  join(root, 'app', 'app', '(tabs)', 'nutrition', 'food.tsx'),
  'utf8'
);

describe('food screen duplicate merge and custom food logDate', () => {
  it('filters out grouped entries when merging duplicates for a meal section', () => {
    const start = foodScreenSource.indexOf('const handleConfirmMergeDuplicates');
    const end = foodScreenSource.indexOf('const handleConfirmCopyDay');
    const body = foodScreenSource.slice(start, end);

    expect(body).toContain('!entry.log.groupId');
  });

  it('sums entry.log.amount for per_serving logs instead of gramWeight and forwards shared enteredUnit', () => {
    const start = foodScreenSource.indexOf('const handleConfirmMergeDuplicates');
    const end = foodScreenSource.indexOf('const handleConfirmCopyDay');
    const body = foodScreenSource.slice(start, end);

    expect(body).toContain("snapshotBasis === 'per_serving'");
    expect(body).toContain('e.log.amount');
    expect(body).toContain('enteredUnit');
    expect(body).toContain('enteredAmount');
  });

  it('passes logDate={selectedDate} to CreateCustomFoodModal', () => {
    const modalIdx = foodScreenSource.indexOf('<CreateCustomFoodModal');
    const modalEnd = foodScreenSource.indexOf('/>', modalIdx);
    const modalProps = foodScreenSource.slice(modalIdx, modalEnd);

    expect(modalProps).toContain('logDate={selectedDate}');
  });
});
