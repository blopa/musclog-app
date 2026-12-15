import { RuleTester } from 'eslint';

const rule = require('../no-set-state-in-effect-wrapper');

const tester = new RuleTester({
  languageOptions: {
    parser: require('@typescript-eslint/parser'),
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

const ERROR = { messageId: 'wrapper' };

tester.run('no-set-state-in-effect-wrapper', rule, {
  valid: [
    `function Screen({ setOuter }) {
      useEffect(() => {
        const sync = () => setOuter(1);
        sync();
      }, []);
    }`,
    `function Screen() {
      const [value, setValue] = useState(0);
      useEffect(() => {
        const setValue = (next) => track(next);
        const sync = () => setValue(1);
        sync();
      }, []);
    }`,
    `function Screen({ id }) {
      useEffect(() => {
        let cancelled = false;
        const load = async () => {
          const value = await fetchValue(id);
          if (!cancelled) {
            setValue(value);
          }
        };
        void load();
        return () => { cancelled = true; };
      }, [id]);
    }`,
    `function Screen() {
      useEffect(() => {
        const sub = AppState.addEventListener('change', () => {
          const sync = () => setActive(true);
          sync();
        });
        return () => sub.remove();
      }, []);
    }`,
    `function Screen() {
      useEffect(() => {
        const log = () => { track('opened'); };
        log();
      }, []);
    }`,
    `function Screen() {
      const sync = () => setValue(1);
      useEffect(() => {
        window.addEventListener('resize', sync);
        return () => window.removeEventListener('resize', sync);
      }, []);
    }`,
    `function useTable() {
      useEffect(() => {
        let timer;
        const schedule = (delayMs) => {
          clearTimeout(timer);
          timer = setTimeout(() => setData(read()), delayMs);
        };
        schedule(0);
        const id = setInterval(() => schedule(100), 1000);
        return () => clearInterval(id);
      }, []);
    }`,
    `function Screen({ id }) {
      useEffect(() => {
        const load = async () => {
          setLoading(true);
          setValue(await fetchValue(id));
        };
        void load();
      }, [id]);
    }`,
    `function Screen() {
      useEffect(() => {
        const timer = setTimeout(() => setReady(true), 100);
        return () => clearTimeout(timer);
      }, []);
    }`,
    `function Screen() {
      const [value, setValue] = useState(0);
      useEffect(() => {
        const run = async () => {
          await load();
          setValue(1);
        };
        void run();
      }, []);
    }`,
    `function Screen() {
      const [value, setValue] = useState(0);
      useEffect(() => {
        const run = async () => {
          setValue(await load());
        };
        void run();
      }, []);
    }`,
    `function Screen() {
      const [value, setValue] = useState(0);
      useEffect(() => {
        const run = async () => {
          load().then(() => setValue(1));
          await other();
        };
        void run();
      }, []);
    }`,
    {
      code: `function Screen() {
        const [resolving, setResolving] = useState(false);
        useEffect(() => {
          const resolve = async () => {
            setResolving(true);
            await load(logs);
            setResolving(false);
          };
          inBackground(resolve(), 'x');
        }, []);
      }`,
      options: [{ checkAsyncPrefix: false }],
    },
  ],
  invalid: [
    {
      code: `function Modal({ visible, initialValues }) {
        const [formValues, setFormValues] = useState(initialValues);
        useEffect(() => {
          if (visible) {
            const syncValues = () => { setFormValues(initialValues); };
            syncValues();
          }
        }, [visible, initialValues]);
      }`,
      errors: [ERROR],
    },
    {
      code: `function Screen() {
        const [count, setCount] = useState(0);
        useEffect(() => {
          function reset() { setCount(0); }
          reset();
        }, []);
      }`,
      errors: [ERROR],
    },
    {
      code: `function Screen() {
        const [width, setWidth] = React.useState(0);
        React.useLayoutEffect(() => {
          const sync = () => setWidth(measure());
          sync();
        }, []);
      }`,
      errors: [ERROR],
    },
    {
      code: `function Screen() {
        const [ready, setReady] = useState(false);
        useEffect(() => {
          (() => { setReady(true); })();
        }, []);
      }`,
      errors: [ERROR],
    },
    {
      code: `function Screen() {
        const [value, setValue] = useState(0);
        useEffect(() => {
          const apply = () => { setValue(1); };
          const sync = () => { apply(); };
          sync();
        }, []);
      }`,
      errors: [ERROR],
    },
    {
      code: `function Screen({ logs }) {
        const [resolving, setResolving] = useState(false);
        useEffect(() => {
          const resolve = async () => {
            setResolving(true);
            await load(logs);
            setResolving(false);
          };
          inBackground(resolve(), 'x');
        }, [logs]);
      }`,
      errors: [ERROR],
    },
    {
      code: `function Screen({ logs }) {
        const [resolving, setResolving] = useState(false);
        useEffect(() => {
          async function resolve() {
            setResolving(true);
            try {
              await a();
            } catch {}
          }
          void resolve();
        }, [logs]);
      }`,
      errors: [ERROR],
    },
    {
      code: `function Screen() {
        const [busy, setBusy] = useState(false);
        useEffect(() => {
          const run = async () => {
            await load(setBusy(true));
          };
          void run();
        }, []);
      }`,
      errors: [ERROR],
    },
    {
      code: `function Screen() {
        const [value, setValue] = useState(0);
        useEffect(() => {
          const apply = () => { setValue(1); };
          const run = async () => {
            apply();
            await other();
          };
          void run();
        }, []);
      }`,
      errors: [ERROR],
    },
  ],
});
