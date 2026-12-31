import { recognizeText } from '@/services/OcrService.android';

jest.mock('rn-mlkit-ocr', () => ({
  recognizeText: jest.fn(async () => ({
    text: '6enku 5,0 r\n100 KKan 418 KlK',
    blocks: [{ text: '6enku 5,0 r', lines: [{ text: '6enku 5,0 r' }] }],
  })),
}));

describe('Android text recognition', () => {
  it('hands back Cyrillic for words its Latin-only recognizer spelled with look-alikes', async () => {
    await expect(recognizeText('file:///label.jpg', 'en-us')).resolves.toMatchObject({
      text: 'белки 5,0 г\n100 ккал 418 кдж',
      blocks: [{ text: 'белки 5,0 г', lines: [{ text: 'белки 5,0 г' }] }],
    });
  });
});
