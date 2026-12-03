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
  ],
  invalid: [
    {
      code: `function Modal({ visible, initialValues }) {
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
        useEffect(() => {
          function reset() { setCount(0); }
          reset();
        }, []);
      }`,
      errors: [ERROR],
    },
    {
      code: `function Screen() {
        React.useLayoutEffect(() => {
          const sync = () => setWidth(measure());
          sync();
        }, []);
      }`,
      errors: [ERROR],
    },
    {
      code: `function Screen() {
        useEffect(() => {
          (() => { setReady(true); })();
        }, []);
      }`,
      errors: [ERROR],
    },
  ],
});
