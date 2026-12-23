import { readFileSync } from 'fs';
import path from 'path';
import ts from 'typescript';

const ROOT_VIEW = 'react-native-gesture-handler/src/components/GestureHandlerRootView.android.tsx';
const MODULE_ID = 7;

type RootElement = { props: { children: { props: { moduleId?: number } } } };

const loadRootView = (): ((props: object) => RootElement) => {
  const source = readFileSync(path.join(__dirname, '../../node_modules', ROOT_VIEW), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      esModuleInterop: true,
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
    },
  });

  const stubs: Record<string, () => unknown> = {
    react: () => jest.requireActual('react'),
    'react/jsx-runtime': () => jest.requireActual('react/jsx-runtime'),
    'react-native': () => ({ StyleSheet: { create: (styles: object) => styles } }),
    '../GestureHandlerRootViewContext': () => ({ default: 'Context' }),
    '../specs/RNGestureHandlerRootViewNativeComponent': () => ({ default: 'RootView' }),
    // Creating the TurboModule is what installs the global on a device.
    '../specs/NativeRNGestureHandlerModule': () => {
      (globalThis as { _RNGH_MODULE_ID?: number })._RNGH_MODULE_ID = MODULE_ID;

      return { default: {} };
    },
  };

  const loaded = { exports: {} as { default: (props: object) => RootElement } };

  new Function('require', 'module', 'exports', outputText)(
    (name: string) => stubs[name](),
    loaded,
    loaded.exports
  );

  return loaded.exports.default;
};

// Metro's inlineRequires leaves the gesture handler native module unloaded until something uses
// it, so the Android root view must load it itself or it mounts without a module id and the app
// crashes at launch ("Tried to access a non-existent registry").
describe('react-native-gesture-handler root view patch', () => {
  it('has the native module loaded before it passes on the module id', () => {
    const element = loadRootView()({});

    expect(element.props.children.props.moduleId).toBe(MODULE_ID);
  });
});
