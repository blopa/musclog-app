import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const { buildScripts } = require('../../scripts/web-build-pipeline');
const WORKFLOW = '.github/workflows/deploy-website.yml';

const read = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');

const raw = read(WORKFLOW);
const code = raw
  .split('\n')
  .filter((line) => !/^\s*#/.test(line))
  .map((line) => line.replace(/\s+#\s.*$/, ''))
  .join('\n');

const JOB_KEYS = ['due', 'build', 'deploy'] as const;

const jobBlock = (name: (typeof JOB_KEYS)[number]): string => {
  const lines = code.split('\n');
  const start = lines.findIndex((line) => line === `  ${name}:`);
  if (start === -1) return '';
  const next = lines.findIndex((line, index) => index > start && /^ {2}[a-z-]+:\s*$/.test(line));
  return lines.slice(start, next === -1 ? undefined : next).join('\n');
};

const due = jobBlock('due');
const build = jobBlock('build');
const deploy = jobBlock('deploy');

describe('deploy-website workflow', () => {
  it('runs on a push to main, on manual dispatch and on a daily schedule', () => {
    expect(code).toMatch(/on:\s*\n\s*push:\s*\n\s*branches:\s*\n\s*-\s*main/);
    expect(code).toMatch(/workflow_dispatch:/);
    expect(code).toMatch(/schedule:\s*\n\s*-\s*cron:\s*'[^']+'/);
  });

  it('never cancels a deployment that is already running', () => {
    expect(code).toMatch(/concurrency:[\s\S]*cancel-in-progress:\s*false/);
  });

  it('decides whether a scheduled run builds through the due check', () => {
    expect(due).toContain('node scripts/blog-posts-due.js');
    expect(build).toMatch(/needs:\s*due\b/);
    expect(build).toContain("needs.due.outputs.due == 'true'");
    expect(deploy).toMatch(/needs:\s*build\b/);
  });

  it('holds the Cloudflare secrets only in the deploy job', () => {
    expect(jobBlock('deploy')).toContain('secrets.');
    expect(deploy).toContain('CLOUDFLARE_API_TOKEN');
    expect(deploy).toContain('CLOUDFLARE_ACCOUNT_ID');
    expect(due).not.toContain('secrets.');
    expect(build).not.toContain('secrets.');
    expect(due).not.toContain('CLOUDFLARE_');
    expect(build).not.toContain('CLOUDFLARE_');
    expect(code.split('secrets.').length - 1).toBe(deploy.split('secrets.').length - 1);
  });

  it('grants the due and build jobs read-only contents and no Pages or OIDC permission', () => {
    expect(due).toMatch(/permissions:\s*\n\s*contents:\s*read/);
    expect(build).toMatch(/permissions:\s*\n\s*contents:\s*read/);
    expect(code).not.toMatch(/pages:\s*write/);
    expect(code).not.toMatch(/id-token:\s*write/);
  });

  it('bounds the build and deploy jobs so a hung step cannot run for hours', () => {
    for (const job of [build, deploy]) {
      const minutes = Number(job.match(/timeout-minutes:\s*(\d+)/)?.[1]);

      expect(minutes).toBeGreaterThan(0);
      expect(minutes).toBeLessThanOrEqual(30);
    }
  });

  it('deploys only from main into the cloudflare-pages environment with a pinned wrangler', () => {
    expect(deploy).toContain("if: github.ref == 'refs/heads/main'");
    expect(deploy).toMatch(/environment:\s*\n\s*name:\s*cloudflare-pages/);
    expect(deploy).toMatch(/wrangler@\d+\.\d+\.\d+/);
    expect(code).not.toMatch(/wrangler@latest/);
    expect(code).not.toMatch(/wrangler@[\^~]/);
    expect(deploy).toContain('pages deploy dist');
    expect(deploy).toContain('--project-name=musclog-website');
    expect(deploy).toContain('--branch=main');
  });

  it('leaves no GitHub Pages leftovers', () => {
    expect(code).not.toContain('upload-pages-artifact');
    expect(code).not.toContain('deploy-pages');
    expect(code).not.toContain('.nojekyll');
    expect(code.toLowerCase()).not.toContain('github-pages');
  });

  it('builds, stamps, copies the dot-folder, checks and uploads in that order', () => {
    const steps = [
      'npm run build-android-web',
      'node scripts/stamp-sitemap-lastmod.js',
      'cp -rL public/.well-known/. dist/.well-known/',
      'node scripts/check-pages-deploy.js',
      'actions/upload-artifact',
    ].map((step) => build.indexOf(step));

    steps.forEach((index) => expect(index).toBeGreaterThan(-1));
    expect([...steps].sort((a, b) => a - b)).toEqual(steps);
  });

  it('uploads hidden files and fails when nothing is found, then downloads the same artifact', () => {
    expect(build).toMatch(/include-hidden-files:\s*true/);
    expect(build).toMatch(/if-no-files-found:\s*error/);
    expect(build).toMatch(/name:\s*website/);
    expect(deploy).toContain('actions/download-artifact');
    expect(deploy).toMatch(/name:\s*website/);
    expect(deploy).toMatch(/path:\s*dist/);
  });
});

describe('package.json build-android-web script', () => {
  it('wires npm to the declared build scripts and keeps required post-build ordering', () => {
    const scripts = JSON.parse(read('package.json')).scripts;
    expect(scripts['build-android-web']).toBe('node scripts/web-build-pipeline.js');

    const index = (name: string) => buildScripts.indexOf(`scripts/${name}.js`);
    expect(buildScripts).toContain('scripts/rename-node-modules-assets.js');
    expect(index('flatten-web-indexes')).toBeGreaterThan(-1);
    expect(index('write-unprefixed-pages')).toBeGreaterThan(-1);
    expect(index('split-large-web-chunks')).toBe(buildScripts.length - 1);
    expect(index('rename-node-modules-assets')).toBeGreaterThan(index('flatten-web-indexes'));
    expect(index('rename-node-modules-assets')).toBeLessThan(index('split-large-web-chunks'));
    expect(index('split-large-web-chunks')).toBeGreaterThan(index('write-unprefixed-pages'));
  });
});

describe('static host files', () => {
  it('ships a noindex 404 page with no script', () => {
    const html = read('public/404.html');

    expect(html).toContain('<meta name="robots" content="noindex"');
    expect(html).toContain('<title>');
    expect(html).not.toContain('<script');
  });

  it('marks the Expo static bundle as immutable in _headers', () => {
    expect(read('public/_headers')).toMatch(
      /\/_expo\/static\/\*\n {2}Cache-Control:[^\n]*immutable/
    );
  });

  it('no longer has a CNAME file', () => {
    expect(fs.existsSync(path.join(ROOT, 'public/CNAME'))).toBe(false);
  });
});
