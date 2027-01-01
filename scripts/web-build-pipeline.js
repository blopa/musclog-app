#!/usr/bin/env node
const { spawnSync } = require('child_process');

const phases = [
  {
    name: 'prepare',
    scripts: [
      'sync-web-images',
      'sync-web-wasm',
      'generate-web-seo-files',
      'generate-ai-resources',
      'generate-program-pdfs',
      'generate-seo-images',
      'generate-guide-images',
    ],
  },
  { name: 'export', scripts: ['export-web-wrapper'] },
  {
    name: 'finalize',
    scripts: [
      'localize-web-exports',
      'write-unprefixed-pages',
      'flatten-web-indexes',
      'rename-node-modules-assets',
      'split-large-web-chunks',
    ],
  },
].map(({ name, scripts }) => ({ name, scripts: scripts.map((script) => `scripts/${script}.js`) }));

const buildScripts = phases.flatMap((phase) => phase.scripts);

function runPipeline({
  prepareOnly = false,
  spawn = spawnSync,
  log = console.log,
  error = console.error,
} = {}) {
  for (const phase of phases) {
    if (prepareOnly && phase.name !== 'prepare') {
      break;
    }

    for (const script of phase.scripts) {
      const start = Date.now();
      log(`[${phase.name}] ${script}`);
      const result = spawn(process.execPath, [script], { stdio: 'inherit', env: process.env });
      const duration = ((Date.now() - start) / 1000).toFixed(2);
      if (result.error || result.signal || result.status !== 0) {
        error(
          `[${phase.name}] ${script} failed after ${duration}s: ${result.error?.message || (result.signal ? `signal ${result.signal}` : `exit ${result.status}`)}`
        );
        return result.status || 1;
      }

      log(`[${phase.name}] ${script} completed in ${duration}s`);
    }
  }

  return 0;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== '--prepare-only')) {
    console.error('Usage: node scripts/web-build-pipeline.js [--prepare-only]');
    process.exitCode = 1;
  } else {
    process.exitCode = runPipeline({ prepareOnly: args.includes('--prepare-only') });
  }
}

module.exports = { buildScripts, runPipeline };
