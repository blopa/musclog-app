import { classifyLabelText } from '@/utils/nutritionLabelText';

const LABELS: Record<string, string> = {
  en: `Nutrition Facts
Serving size 30 g
Energy 1672 kJ / 400 kcal
Fat 20 g of which saturates 8 g
Carbohydrate 40 g of which sugars 3.5 g
Fibre 2 g
Protein 8.0 g
Salt 0.1 g`,
  es: `Información nutricional
Valor energético 1672 kJ / 400 kcal
Grasas 20 g
de las cuales saturadas 8 g
Hidratos de carbono 40 g
azúcares 3,5 g
Fibra 2 g
Proteínas 8 g
Sal 0,1 g`,
  nl: `Voedingswaarden
Energie 1672 kJ / 400 kcal
Vet 20 g
waarvan verzadigd 8 g
Koolhydraten 40 g
waarvan suikers 3,5 g
Vezels 2 g
Eiwit 8 g
Zout 0,1 g`,
  'pt-BR': `Informação nutricional
Valor energético 1672 kJ / 400 kcal
Gorduras totais 20 g
Carboidratos 40 g
Açúcares 3,5 g
Fibra alimentar 2 g
Proteínas 8 g
Sódio 100 mg`,
  ru: `Пищевая ценность на 100 г
Энергетическая ценность 1672 кДж / 400 ккал
Жиры 20 г
Углеводы 40 г
в том числе сахара 3,5 г
Белки 8 г
Соль 0,1 г`,
  de: `Nährwerte
Brennwert 1672 kJ / 400 kcal
Fett 20 g
Kohlenhydrate 40 g
davon Zucker 3,5 g
Eiweiß 8 g
Salz 0,1 g
Ballaststoffe 2 g`,
  fr: `Valeur nutritionnelle
Énergie 1672 kJ / 400 kcal
Matières grasses 20 g
Glucides 40 g
dont sucres 3,5 g
Fibres 2 g
Protéines 8 g
Sel 0,1 g`,
  it: `Informazioni nutrizionali
Valore energetico 1672 kJ / 400 kcal
Grassi 20 g
Carboidrati 40 g
di cui zuccheri 3,5 g
Fibre 2 g
Proteine 8 g
Sale 0,1 g`,
  pl: `Wartość odżywcza
Wartość energetyczna 1672 kJ / 400 kcal
Tłuszcz 20 g
Węglowodany 40 g
w tym cukry 3,5 g
Białko 8 g
Sól 0,1 g
Błonnik 2 g`,
  tr: `Besin değerleri
Enerji 1672 kJ / 400 kcal
Yağ 20 g
Karbonhidrat 40 g
Şeker 3,5 g
Protein 8 g
Tuz 0,1 g
Lif 2 g`,
};

describe('classifyLabelText', () => {
  it.each(Object.entries(LABELS))('recognises a %s nutrition label', (_language, text) => {
    expect(classifyLabelText(text)).toBe('label');
  });

  it('does not reject a garbled OCR label that still has nutrient names and numbers', () => {
    const garbled = `Nutr1t1on lnformation per 1OO g
Ene rgy 1672 kJ / 4OO kcal
Fat 2O g of wh1ch saturates 8 g
Carbohydr ate 4O g
Sugars 3. 5g
Prote1n 8.O g
Salt O.1 g
Fibre 2g`;

    expect(classifyLabelText(garbled)).not.toBe('notLabel');
  });

  it.each([
    [
      'a shop receipt',
      `SUPERMARKET CENTRAL\n12/03/2026 14:22\nMilk 1L 1.20\nBread 0.95\nEggs x12 3.40\nTOTAL 5.55\nCARD ****1234\nTHANK YOU`,
    ],
    [
      'a package front',
      `CRUNCHY OATS\nWholegrain breakfast cereal\nWith honey and almonds\nNet weight 500 g`,
    ],
    [
      'a restaurant menu',
      `STARTERS\nBruschetta with tomato and basil\nSoup of the day\nMAINS\nGrilled salmon with lemon\nRibeye steak with fries\nDESSERTS\nTiramisu`,
    ],
  ])('does not call %s a label', (_label, text) => {
    expect(classifyLabelText(text)).not.toBe('label');
  });

  it.each([
    ['empty text', ''],
    ['a few random words', 'blue table window pencil'],
    ['a soft drink name', 'Coca-Cola zero sugar'],
  ])('says notLabel for %s', (_label, text) => {
    expect(classifyLabelText(text)).toBe('notLabel');
  });
});
