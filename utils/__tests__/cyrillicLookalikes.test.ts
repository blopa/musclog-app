import { restoreCyrillic, restoreCyrillicOcr } from '@/utils/cyrillicLookalikes';
import { readLabelFrame } from '@/utils/liveLabel';
import { classifyLabelText } from '@/utils/nutritionLabelText';

const PARAGRAPH = [
  'Tlmuesaa ueHHOCTb 100 r npoAyKTa',
  '(cpeAHWe 3HaveHKA): 6enku -12,7r, xupbl -11,5 r,',
  'yrneBoAbi -0,7 r. BHepreTnyeCKas yeHHOCTb:',
  '657 KAx/157 KKan. CpoK rOgHOCTN',
].join('\n');

const TABLE = [
  'luyeBas yeHHOCTb Ha 100r',
  'SHepreTWYeCKaA UEHHOCTB 1530 KIlx / 365 KKan',
  'Kupbl 6,4 r',
  'B TOM MCNe HaCbILleHHbIe 1,2 r',
  'YrneBobl 61 r',
  'caxapa 12 r',
  'TlMueBble BONOKHa 6,7 r',
  'Benku 12 r',
  'CoNb 0,08 r',
].join('\n');

const frameOf = (text: string) =>
  readLabelFrame(
    restoreCyrillicOcr({ text, blocks: text.split('\n').map((line) => ({ text: line })) }),
    ''
  );

describe('Russian read by a recognizer that only knows Latin letters', () => {
  it('reads a paragraph label', () => {
    expect(frameOf(PARAGRAPH).checked).toMatchObject({
      kcal: 157,
      protein: 12.7,
      fat: 11.5,
      carbs: 0.7,
    });
  });

  it('reads a table label', () => {
    expect(frameOf(TABLE).checked).toMatchObject({
      kcal: 365,
      fat: 6.4,
      carbs: 61,
      protein: 12,
      fiber: 6.7,
      saturatedFat: 1.2,
      sugar: 12,
      sodiumMg: 32,
    });
  });

  it('reads the rarer spellings of carbohydrates', () => {
    expect(restoreCyrillic('257 KKan 100 KlK\nytnesogbl 3,0r\nyrmeBogs 4,3')).toBe(
      '257 ккал 100 кдж\nуглеводы 3,0г\nуглеводы 4,3'
    );
  });

  it('is then recognised as a label', () => {
    expect(classifyLabelText(restoreCyrillic(TABLE))).toBe('label');
  });

  it('puts the lines and blocks back together with the text', () => {
    const restored = restoreCyrillicOcr({
      text: '6enku 5 r\n100 KKan',
      blocks: [{ text: '6enku 5 r', lines: [{ text: '6enku 5 r' }] }, { text: '100 KKan' }],
    });

    expect(restored.text).toBe('белки 5 г\n100 ккал');
    expect(restored.blocks).toEqual([
      { text: 'белки 5 г', lines: [{ text: 'белки 5 г' }] },
      { text: '100 ккал' },
    ]);
  });

  it.each([
    'Nutrition: energy 250 kcal, protein 5 r, fat 3 g, carbs 20 g',
    'Voedingswaarde per 100 g: energie 1530 kJ / 365 kcal, vetten 6,4 g, eiwitten 12 g',
    'Wartość odżywcza: białko 12 g, tłuszcz 6 g, kup teraz, sól 1 g',
    'Besin değerleri: yağ 6 g, karbonhidrat 61 g, protein 12 g, tuz 0,1 g',
    'Пищевая ценность: белки 12 г, жиры 6 г, углеводы 61 г, 365 ккал',
    'Only one look-alike: 250 KKan, protein 5 r',
  ])('leaves other text alone: %s', (text) => {
    expect(restoreCyrillic(text)).toBe(text);
  });
});
