const { buildScripts, runPipeline } = require('../web-build-pipeline');

describe('web build pipeline', () => {
  it('runs all build scripts in order with inherited output and environment', () => {
    const spawn = jest.fn(() => ({ status: 0 }));
    const log = jest.fn();
    expect(runPipeline({ spawn, log })).toBe(0);
    expect(buildScripts).toEqual([
      'scripts/sync-web-images.js',
      'scripts/sync-web-wasm.js',
      'scripts/generate-web-seo-files.js',
      'scripts/generate-ai-resources.js',
      'scripts/generate-program-pdfs.js',
      'scripts/generate-seo-images.js',
      'scripts/generate-guide-images.js',
      'scripts/export-web-wrapper.js',
      'scripts/localize-web-exports.js',
      'scripts/write-unprefixed-pages.js',
      'scripts/flatten-web-indexes.js',
      'scripts/rename-node-modules-assets.js',
      'scripts/split-large-web-chunks.js',
    ]);
    expect(spawn.mock.calls.map((call: any[]) => call[1][0])).toEqual(buildScripts);
    expect(spawn).toHaveBeenCalledWith(process.execPath, [buildScripts[0]], {
      stdio: 'inherit',
      env: process.env,
    });
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/completed in .*s/));
  });

  it('runs only preparation when requested', () => {
    const spawn = jest.fn(() => ({ status: 0 }));
    expect(runPipeline({ prepareOnly: true, spawn, log: jest.fn() })).toBe(0);
    expect(spawn).toHaveBeenCalledTimes(7);
  });

  it('stops on failure and reports a signal', () => {
    const spawn = jest.fn(() => ({ status: null, signal: 'SIGTERM' }));
    const error = jest.fn();
    expect(runPipeline({ spawn, log: jest.fn(), error })).toBe(1);
    expect(spawn).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('signal SIGTERM'));
  });
});
