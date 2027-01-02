import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

const root = join(__dirname, '..', '..');
const CHART =
  /<(LineChart|BarChart|AreaChart|SpiderChart|MultipleLinesChart|StackedBarChart|StackedBarLineChart|BarLineChart)\n[\s\S]*?\/>/g;

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = relative(root, full).replace(/\\/g, '/');
    if (name === '__tests__' || rel === 'app/app/test' || rel === 'app/(website)') {
      continue;
    }

    if (statSync(full).isDirectory()) {
      sourceFiles(full, out);
    } else if (/\.tsx$/.test(name)) {
      out.push(full);
    }
  }

  return out;
}

describe('chart text alternatives', () => {
  it('every chart on a screen is given an accessibilityLabel', () => {
    const charts = [
      ...sourceFiles(join(root, 'app')),
      ...sourceFiles(join(root, 'components')),
    ].flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(CHART)].map((match) => ({
        file: relative(root, file).replace(/\\/g, '/'),
        source: match[0],
      }))
    );

    expect(charts.length).toBeGreaterThan(20);
    expect(
      charts.filter(({ source }) => !source.includes('accessibilityLabel=')).map(({ file }) => file)
    ).toEqual([]);
  });
});
