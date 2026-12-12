import fs from 'node:fs';
import path from 'node:path';

const { addLlamaRnSlimming, DROPPED_LIBRARIES, KEPT_CMAKE_VARIANTS } = require('../withLlamaRn');

const ROOT = path.resolve(__dirname, '../..');
const APP_BUILD_GRADLE = path.join(ROOT, 'android/app/build.gradle');
const GRADLE_PROPERTIES = path.join(ROOT, 'android/gradle.properties');
const LLAMA_RN = path.join(ROOT, 'node_modules/llama.rn/android');
const PREBUILT_ARM64 = path.join(LLAMA_RN, 'src/main/jniLibs/arm64-v8a');
const LOADER = path.join(LLAMA_RN, 'src/main/java/com/rnllama/RNLlama.java');
const CMAKE = path.join(LLAMA_RN, 'src/main/CMakeLists.txt');
const LLAMA_GRADLE = path.join(LLAMA_RN, 'build.gradle');
const RUNTIME = path.join(ROOT, 'services/localModels/llamaRuntime.ts');

const TEMPLATE = `android {
}

dependencies {
}
`;

// Plain ARMv8 for every 64-bit ARM phone, the two fast builds most phones pick, and emulators.
const KEPT_LIBRARIES = [
  'librnllama_v8.so',
  'librnllama_jni_v8.so',
  'librnllama_v8_2_dotprod.so',
  'librnllama_jni_v8_2_dotprod.so',
  'librnllama_v8_2_dotprod_i8mm.so',
  'librnllama_jni_v8_2_dotprod_i8mm.so',
  'librnllama_x86_64.so',
  'librnllama_jni_x86_64.so',
];

describe('withLlamaRn', () => {
  const result: string = addLlamaRnSlimming(TEMPLATE);

  it('leaves out the unused llama.rn variants and their JNI wrappers', () => {
    expect(DROPPED_LIBRARIES).toEqual([
      'librnllama_v8_2.so',
      'librnllama_jni_v8_2.so',
      'librnllama_v8_2_i8mm.so',
      'librnllama_jni_v8_2_i8mm.so',
      'librnllama_v8_2_dotprod_i8mm_hexagon_opencl.so',
      'librnllama_jni_v8_2_dotprod_i8mm_hexagon_opencl.so',
      'librnllama.so',
      'librnllama_jni.so',
    ]);

    for (const name of DROPPED_LIBRARIES) {
      expect(result).toContain(`"**/${name}",`);
    }
  });

  it('never leaves out a variant a phone needs', () => {
    for (const name of KEPT_LIBRARIES) {
      expect(result).not.toContain(`"**/${name}"`);
    }
  });

  it('stops llama.rn copying its Hexagon libraries into the app assets', () => {
    expect(result).toContain('tasks.matching { it.name == "syncRNLlamaHtpAssets" }');
    expect(result).toContain('enabled = false');
    expect(result).toContain('delete(file("src/main/assets/ggml-hexagon"))');
  });

  it('fails the build when the prebuilt libraries were never downloaded', () => {
    expect(result).toContain('jniLibs/arm64-v8a/librnllama_v8.so');
    expect(result).toContain('throw new GradleException(');
  });

  it('is idempotent', () => {
    expect(addLlamaRnSlimming(result)).toBe(result);
  });

  it('is mirrored in the committed android/app/build.gradle', () => {
    const committed = fs.readFileSync(APP_BUILD_GRADLE, 'utf8');
    const block = result.slice(TEMPLATE.trimEnd().length).trim();

    expect(committed).toContain(block);
  });

  it('builds only the kept variants, as the committed gradle.properties says', () => {
    expect(fs.readFileSync(GRADLE_PROPERTIES, 'utf8')).toContain(
      `rnllamaVariants=${KEPT_CMAKE_VARIANTS.join(',')}`
    );
  });

  // If llama.rn renames a file or task, an exclude would silently stop matching and the size
  // would come back without any build error.
  describe('still matches the installed llama.rn', () => {
    // A renamed CMake target would be skipped without an error, leaving a phone with no library.
    it('builds a JNI wrapper for every kept variant', () => {
      const cmake = fs.readFileSync(CMAKE, 'utf8');

      for (const variant of KEPT_CMAKE_VARIANTS) {
        const wrapper = variant.replace(/^rnllama/, 'rnllama_jni');

        expect(cmake).toContain(`build_rnllama_jni("${wrapper}" "${variant}"`);
      }
    });

    it('ships every dropped core under the name we exclude', () => {
      const prebuilt = fs.readdirSync(PREBUILT_ARM64);

      for (const name of DROPPED_LIBRARIES.filter((lib: string) => !lib.includes('_jni'))) {
        expect(prebuilt).toContain(name);
      }
    });

    it('builds every dropped JNI wrapper under the name we exclude', () => {
      const cmake = fs.readFileSync(CMAKE, 'utf8');

      for (const name of DROPPED_LIBRARIES.filter((lib: string) => lib.includes('_jni'))) {
        const target = name.replace(/^lib/, '').replace(/\.so$/, '');

        expect(cmake).toContain(`build_rnllama_jni("${target}"`);
      }
    });

    it('registers the Hexagon asset task we disable', () => {
      expect(fs.readFileSync(LLAMA_GRADLE, 'utf8')).toContain('"syncRNLlamaHtpAssets"');
    });

    // Dropping a variant is only safe while a missing one falls through to the next.
    it('falls back when a variant is missing, down to plain v8', () => {
      const loader = fs.readFileSync(LOADER, 'utf8');

      expect(loader).toMatch(/catch \(UnsatisfiedLinkError ignored\)\s*\{\s*return false;/);
      expect(loader).toContain('tryLoadLibrary("rnllama_jni_v8_2_dotprod_i8mm")');
      expect(loader).toContain('tryLoadLibrary("rnllama_jni_v8_2_dotprod")');
      expect(loader).toContain('tryLoadLibrary("rnllama_jni_v8")');
    });
  });

  // The Hexagon/OpenCL build only helps when layers are offloaded. Turning offload on for
  // Android means bringing that variant (and the Hexagon assets) back.
  it('is only safe while Android offloads nothing to the GPU or NPU', () => {
    expect(fs.readFileSync(RUNTIME, 'utf8')).toContain(
      "n_gpu_layers: Platform.OS === 'ios' ? 99 : 0"
    );
  });

  it('forwards { enableOpenCLAndHexagon: false, ...props } to llama.rn outside Jest', () => {
    const llamaPluginSource = fs.readFileSync(
      path.join(ROOT, 'node_modules/llama.rn/lib/module/expo-plugin/withLlamaRN.js'),
      'utf8'
    );
    expect(llamaPluginSource).toContain('enableOpenCLAndHexagon = true');

    const mockPlugin = jest.fn((config: unknown) => config);
    const mockWithAppBuildGradle = jest.fn((config: unknown, fn: (c: any) => any) => {
      fn({ modResults: { contents: TEMPLATE } });
      return config;
    });
    const mockWithGradleProperties = jest.fn((config: unknown, fn: (c: any) => any) => {
      fn({ modResults: [] });
      return config;
    });
    const prevWorkerId = process.env.JEST_WORKER_ID;

    try {
      delete process.env.JEST_WORKER_ID;
      jest.isolateModules(() => {
        jest.doMock('expo/config-plugins', () => ({
          withAppBuildGradle: mockWithAppBuildGradle,
          withGradleProperties: mockWithGradleProperties,
        }));
        jest.doMock('llama.rn/app.plugin.js', () => ({ default: mockPlugin }));

        const withLlamaRn = require('../withLlamaRn');
        const baseConfig = { name: 'musclog' };

        withLlamaRn(baseConfig);
        expect(mockPlugin).toHaveBeenLastCalledWith(baseConfig, {
          enableOpenCLAndHexagon: false,
        });

        withLlamaRn(baseConfig, { forceCxx20: false });
        expect(mockPlugin).toHaveBeenLastCalledWith(baseConfig, {
          enableOpenCLAndHexagon: false,
          forceCxx20: false,
        });

        withLlamaRn(baseConfig, { enableOpenCLAndHexagon: true });
        expect(mockPlugin).toHaveBeenLastCalledWith(baseConfig, {
          enableOpenCLAndHexagon: true,
        });
      });
    } finally {
      if (prevWorkerId !== undefined) {
        process.env.JEST_WORKER_ID = prevWorkerId;
      }
      jest.dontMock('expo/config-plugins');
      jest.dontMock('llama.rn/app.plugin.js');
    }
  });
});
