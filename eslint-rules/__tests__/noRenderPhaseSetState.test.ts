import { RuleTester } from 'eslint';

const rule = require('../no-render-phase-set-state');

const tester = new RuleTester({
  languageOptions: {
    parser: require('@typescript-eslint/parser'),
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

const ERROR = { messageId: 'renderPhase' };

tester.run('no-render-phase-set-state', rule, {
  valid: [
    `function Screen() {
      const [open, setOpen] = useState(false);
      return <Button onPress={() => setOpen(true)} />;
    }`,
    `function Screen({ id }) {
      const [value, setValue] = useState(null);
      useEffect(() => {
        fetchValue(id).then(setValue);
      }, [id]);
    }`,
    `function Screen({ id }) {
      const [label, setLabel] = useKeyedState(() => String(id), [id]);
      return <Text>{label}</Text>;
    }`,
    `function Screen({ setOuter }) {
      setOuter(1);
    }`,
    `function helper() {
      const [value, setValue] = useState(0);
      setValue(1);
    }`,
    `function Screen() {
      const [value, setValue] = useState(0);
      const handle = useCallback(() => setValue(1), []);
      return handle;
    }`,
  ],
  invalid: [
    {
      code: `function Screen({ value }) {
        const [seen, setSeen] = useState(value);
        if (seen !== value) {
          setSeen(value);
        }
      }`,
      errors: [ERROR],
    },
    {
      code: `function useThing(flag) {
        const [state, dispatch] = useReducer(reducer, initial);
        if (flag) {
          dispatch({ type: 'reset' });
        }
      }`,
      errors: [ERROR],
    },
    {
      code: `const Card = ({ visible }) => {
        const [open, setOpen] = useSubModalVisibility(visible);
        if (!visible && open) {
          setOpen(false);
        }
      };`,
      errors: [ERROR],
    },
    {
      code: `const Row = memo(function ({ id }) {
        const [selected, setSelected] = useState(id);
        if (selected !== id) setSelected(id);
      });`,
      errors: [ERROR],
    },
    {
      code: `function Screen({ id }) {
        const [label, setLabel] = useKeyedState(() => '', [id]);
        setLabel('x');
      }`,
      errors: [ERROR],
    },
  ],
});
