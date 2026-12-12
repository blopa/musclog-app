import fs from 'fs';
import path from 'path';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

// llama.rn 0.13.0 published `rnllamaBuildFromSource=true`, which compiles llama.cpp nine times.
describe('llama.rn Android patch', () => {
  it('links the prebuilt libraries instead of compiling llama.cpp', () => {
    expect(read('node_modules/llama.rn/android/gradle.properties')).not.toContain(
      'rnllamaBuildFromSource'
    );
    expect(read('android/gradle.properties')).not.toContain('rnllamaBuildFromSource');
  });

  // The app does not package librnllama.so, so loading it by name would make every load fail.
  it('leaves the generic core to the JNI wrapper that links it', () => {
    const loader = read('node_modules/llama.rn/android/src/main/java/com/rnllama/RNLlama.java');

    expect(loader).not.toContain('System.loadLibrary("rnllama");');
    expect(loader).toContain('tryLoadLibrary("rnllama_jni_v8")');
    expect(loader).toContain('nativeSetLoadedLibrary(loadedLib);');
  });
});
