import { layoutSetCardHeader } from '@/utils/setCardHeader';

const header = {
  title: 'Set 1',
  typeLabels: ['Normal', 'Warm-up', 'Drop set'],
  fontScale: 1,
  titleSize: 16,
  labelSize: 14,
  chromeWidth: 138,
  stickerWidth: 48,
};

describe('layoutSetCardHeader', () => {
  it('keeps the sticker and the controls beside the title before the card is measured', () => {
    expect(layoutSetCardHeader({ ...header, cardWidth: null })).toEqual({
      controlsBeside: true,
      showSticker: true,
    });
  });

  it('fits everything on one row on a narrow phone', () => {
    expect(layoutSetCardHeader({ ...header, cardWidth: 328 })).toEqual({
      controlsBeside: true,
      showSticker: true,
    });
  });

  it('gives up the sticker before a long set type label squeezes the title', () => {
    expect(
      layoutSetCardHeader({
        ...header,
        title: 'Serie 1',
        typeLabels: ['Normale', 'Riscaldamento', 'Drop set'],
        cardWidth: 328,
      })
    ).toEqual({ controlsBeside: true, showSticker: false });
  });

  it('drops the controls under the title when not even the bare title fits', () => {
    expect(
      layoutSetCardHeader({
        ...header,
        title: 'Подход 1',
        typeLabels: ['Обычный', 'Разминка', 'Дроп-сет'],
        cardWidth: 245,
      })
    ).toEqual({ controlsBeside: false, showSticker: true });
  });

  it('counts the text scale on both the title and the label', () => {
    expect(layoutSetCardHeader({ ...header, cardWidth: 328, fontScale: 1.6 })).toEqual({
      controlsBeside: true,
      showSticker: false,
    });
  });
});
