import fs from 'fs';
import os from 'os';
import path from 'path';
import sharp from 'sharp';

const { compressImagesIn } = require('../withCompressedImages') as {
  compressImagesIn: (directory: string) => Promise<void>;
};

const SOURCE = path.join(__dirname, '../../assets/theme-icons/icon-bg-kinetic-light.png');

describe('withCompressedImages', () => {
  let directory: string;

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'compressed-images-'));
  });

  afterEach(() => {
    fs.rmSync(directory, { recursive: true, force: true });
  });

  const write = async (name: string, data: Buffer) => {
    const file = path.join(directory, name);
    await fs.promises.mkdir(path.dirname(file), { recursive: true });
    await fs.promises.writeFile(file, data);
    return file;
  };

  it('shrinks PNGs and turns PNG data named .webp into WebP', async () => {
    const source = await sharp(SOURCE).resize(192, 192).png().toBuffer();
    const png = await write('drawable/logo.png', source);
    const webp = await write('mipmap/icon.webp', source);

    await compressImagesIn(directory);

    expect(fs.statSync(png).size).toBeLessThan(source.length);
    expect(fs.statSync(webp).size).toBeLessThan(source.length);
    expect((await sharp(webp).metadata()).format).toBe('webp');
  });

  it('leaves nine-patches and images that are already WebP alone', async () => {
    const source = await sharp(SOURCE).resize(192, 192).png().toBuffer();
    const lossy = await sharp(source).webp({ quality: 100 }).toBuffer();
    const ninePatch = await write('drawable/button.9.png', source);
    const webp = await write('mipmap/icon.webp', lossy);

    await compressImagesIn(directory);

    expect(fs.readFileSync(ninePatch)).toEqual(source);
    expect(fs.readFileSync(webp)).toEqual(lossy);
  });
});
