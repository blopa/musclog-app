import {
  bodyDisplayRange,
  bodyRangeText,
  clampBodyDisplay,
  isBodyTextWrong,
  parseBodyText,
  readBodyText,
} from '@/utils/bodyLimits';

const fakeT = (key: string, params?: Record<string, unknown>) => `${key}:${JSON.stringify(params)}`;

describe('parseBodyText', () => {
  it.each([
    ['70', 70],
    ['70.5', 70.5],
    ['70,5', 70.5],
    ['70.', 70],
    [' 70 ', 70],
  ])('reads %p as %p', (text, expected) => {
    expect(parseBodyText(text)).toBe(expected);
  });

  it.each(['', 'abc', '-5', '70.5.5'])('returns null for %p', (text) => {
    expect(parseBodyText(text)).toBeNull();
  });
});

describe('readBodyText', () => {
  it('accepts metric weights from 30 to 300 kg inclusive', () => {
    expect(readBodyText('weight', '29.9', 'metric')).toBeNull();
    expect(readBodyText('weight', '30', 'metric')).toBe(30);
    expect(readBodyText('weight', '300', 'metric')).toBe(300);
    expect(readBodyText('weight', '300.1', 'metric')).toBeNull();
  });

  it('accepts metric heights from 100 to 250 cm inclusive', () => {
    expect(readBodyText('height', '69', 'metric')).toBeNull();
    expect(readBodyText('height', '100', 'metric')).toBe(100);
    expect(readBodyText('height', '250', 'metric')).toBe(250);
    expect(readBodyText('height', '251', 'metric')).toBeNull();
  });

  it('checks imperial weights in pounds against the kilogram bounds', () => {
    expect(readBodyText('weight', '66', 'imperial')).toBeNull();
    expect(readBodyText('weight', '67', 'imperial')).not.toBeNull();
    expect(readBodyText('weight', '661', 'imperial')).not.toBeNull();
    expect(readBodyText('weight', '662', 'imperial')).toBeNull();
  });

  it('checks imperial heights in inches against the centimetre bounds', () => {
    expect(readBodyText('height', '39', 'imperial')).toBeNull();
    expect(readBodyText('height', '40', 'imperial')).not.toBeNull();
    expect(readBodyText('height', '98', 'imperial')).not.toBeNull();
    expect(readBodyText('height', '99', 'imperial')).toBeNull();
  });
});

describe('isBodyTextWrong', () => {
  it('does not call a blank field wrong', () => {
    expect(isBodyTextWrong('weight', '', 'metric')).toBe(false);
    expect(isBodyTextWrong('height', '   ', 'metric')).toBe(false);
  });

  it('calls zero wrong by default', () => {
    expect(isBodyTextWrong('weight', '0', 'metric')).toBe(true);
  });

  it('does not call zero wrong when zero means unset', () => {
    expect(isBodyTextWrong('weight', '0', 'metric', { zeroIsUnset: true })).toBe(false);
  });

  it('calls an out-of-range height wrong', () => {
    expect(isBodyTextWrong('height', '69', 'metric')).toBe(true);
  });
});

describe('bodyDisplayRange', () => {
  it('converts the weight bounds to whole pounds on an imperial account', () => {
    expect(bodyDisplayRange('weight', 'imperial')).toEqual({ min: 67, max: 661 });
  });

  it('converts the height bounds to whole inches on an imperial account', () => {
    expect(bodyDisplayRange('height', 'imperial')).toEqual({ min: 40, max: 98 });
  });

  it('keeps the weight bounds in kilograms on a metric account', () => {
    expect(bodyDisplayRange('weight', 'metric')).toEqual({ min: 30, max: 300 });
  });
});

describe('bodyRangeText', () => {
  it('formats the metric weight range in kilograms', () => {
    expect(bodyRangeText(fakeT as any, 'weight', 'metric')).toBe(
      `common.bodyRange:${JSON.stringify({
        min: 'common.weightFormatKg:{"value":30}',
        max: 'common.weightFormatKg:{"value":300}',
      })}`
    );
  });

  it('formats the imperial weight range in pounds', () => {
    expect(bodyRangeText(fakeT as any, 'weight', 'imperial')).toBe(
      `common.bodyRange:${JSON.stringify({
        min: 'common.weightFormatLbs:{"value":67}',
        max: 'common.weightFormatLbs:{"value":661}',
      })}`
    );
  });

  it('formats the imperial height range as feet and inches', () => {
    expect(bodyRangeText(fakeT as any, 'height', 'imperial')).toBe(
      `common.bodyRange:${JSON.stringify({
        min: 'common.heightFormatImperial:{"feet":3,"inches":4}',
        max: 'common.heightFormatImperial:{"feet":8,"inches":2}',
      })}`
    );
  });

  it('formats the body fat range as percentages regardless of units', () => {
    expect(bodyRangeText(fakeT as any, 'bodyFat', 'metric')).toBe(
      `common.bodyRange:${JSON.stringify({ min: '5%', max: '60%' })}`
    );
    expect(bodyRangeText(fakeT as any, 'bodyFat', 'imperial')).toBe(
      `common.bodyRange:${JSON.stringify({ min: '5%', max: '60%' })}`
    );
  });
});

describe('bodyFat limits and clampBodyDisplay', () => {
  it('accepts body fat from 5 to 60% inclusive', () => {
    expect(readBodyText('bodyFat', '4.9', 'metric')).toBeNull();
    expect(readBodyText('bodyFat', '5', 'metric')).toBe(5);
    expect(readBodyText('bodyFat', '60', 'imperial')).toBe(60);
    expect(readBodyText('bodyFat', '60.1', 'imperial')).toBeNull();
  });

  it('clamps display values to the unit-aware bodyLimits bounds', () => {
    expect(clampBodyDisplay('weight', 20, 'metric')).toBe(30);
    expect(clampBodyDisplay('weight', 500, 'metric')).toBe(300);
    expect(clampBodyDisplay('weight', 20, 'imperial')).toBe(67);
    expect(clampBodyDisplay('weight', 700, 'imperial')).toBe(661);
    expect(clampBodyDisplay('bodyFat', 2, 'metric')).toBe(5);
    expect(clampBodyDisplay('bodyFat', 80, 'metric')).toBe(60);
  });
});
