import { recognizeLabelText } from '@/services/labelOcr';
import { recognizeText } from '@/services/OcrService';

jest.mock('@/services/OcrService', () => ({ recognizeText: jest.fn() }));

describe('recognizeLabelText', () => {
  it('hands back Cyrillic for words a Latin-only recognizer spelled with look-alikes', async () => {
    (recognizeText as jest.Mock).mockResolvedValue({
      text: '6enku 5,0 r\n100 KKan 418 KlK',
      blocks: [{ text: '6enku 5,0 r', lines: [{ text: '6enku 5,0 r' }] }],
    });

    await expect(recognizeLabelText('file:///label.jpg', 'en-US')).resolves.toMatchObject({
      text: 'белки 5,0 г\n100 ккал 418 кдж',
      blocks: [{ text: 'белки 5,0 г', lines: [{ text: 'белки 5,0 г' }] }],
    });
    expect(recognizeText).toHaveBeenCalledWith('file:///label.jpg', 'en-US');
  });
});
