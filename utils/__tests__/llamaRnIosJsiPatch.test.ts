import fs from 'fs';
import path from 'path';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

// React Native 0.88 ships no RCTCxxBridge, so llama.rn's iOS install: cannot read the bridge's
// runtime. The patch installs the JSI bindings through RCTTurboModuleWithJSIBindings instead and
// keeps the old path only where the header exists.
describe('llama.rn iOS JSI patch', () => {
  const mm = read('node_modules/llama.rn/ios/RNLlama.mm');

  it('guards the bridge runtime access behind the header check', () => {
    expect(mm).toContain('#if __has_include(<React/RCTCxxBridge.h>)');

    const guarded = mm.indexOf('#if RNLLAMA_HAS_CXX_BRIDGE');
    const firstUse = mm.indexOf('id<RNLlamaBridgeRuntimeAccess> cxxBridge');

    expect(guarded).toBeGreaterThan(-1);
    expect(firstUse).toBeGreaterThan(guarded);
  });

  it('installs the bindings from the TurboModule hook and reports it from install()', () => {
    expect(mm).toContain('@interface RNLlama () <RCTTurboModule, RCTTurboModuleWithJSIBindings>');

    const hook = mm.slice(mm.indexOf('- (void)installJSIBindingsWithRuntime:'));

    expect(hook).toContain('rnllama_jsi::installJSIBindings(runtime, callInvoker);');
    expect(hook).toContain('_jsiInstalledByTurboModule = true;');
    expect(mm).toContain('resolve(_jsiInstalledByTurboModule ? @true : @false);');
  });

  it('is a TurboModule, or React Native serves it through legacy interop and never calls the hook', () => {
    expect(mm).toMatch(/@interface RNLlama \(\) <RCTTurboModule,/);
    expect(mm).toContain('#ifndef RCT_NEW_ARCH_ENABLED\n#error');
    expect(mm).toContain('- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:');
  });

  it('ships the patch for the pinned version and changes no other iOS file', () => {
    const installed = JSON.parse(read('node_modules/llama.rn/package.json')).version;
    const patchFile = `patches/llama.rn+${installed}.patch`;

    expect(installed).toBe('0.13.0');

    const patch = read(patchFile);
    const files = [...patch.matchAll(/^diff --git a\/(\S+)/gm)].map((m) => m[1]);

    expect(files.filter((file) => file.startsWith('node_modules/llama.rn/ios/'))).toEqual([
      'node_modules/llama.rn/ios/RNLlama.mm',
    ]);
  });
});
