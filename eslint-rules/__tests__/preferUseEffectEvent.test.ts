import { RuleTester } from 'eslint';

const rule = require('../prefer-use-effect-event');

const tester = new RuleTester({
  languageOptions: {
    parser: require('@typescript-eslint/parser'),
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

const ERROR = { messageId: 'latestValue' };

tester.run('prefer-use-effect-event', rule, {
  valid: [
    `function useTicker(onTick) {
      const onTickRef = useRef(onTick);
      useEffect(() => { onTickRef.current = onTick; });
      const stableTick = useCallback(() => onTickRef.current(), []);
      return stableTick;
    }`,
    `function Input() {
      const inputRef = useRef(null);
      useEffect(() => { inputRef.current?.focus(); }, []);
      return <TextInput ref={inputRef} />;
    }`,
    `function useTimer() {
      const timerRef = useRef(null);
      useEffect(() => {
        timerRef.current = setTimeout(() => {}, 10);
        return () => clearTimeout(timerRef.current);
      }, []);
    }`,
    `function useTicker(onTick) {
      const onTickRef = useRef(onTick);
      useEffect(() => { onTickRef.current = onTick; });
    }`,
    `function useTicker(onTick) {
      const onTickRef = useRef(onTick);
      useEffect(() => { onTickRef.current = onTick; });
      return () => onTickRef.current();
    }`,
    `function Screen() {
      const countRef = useRef(0);
      const onPress = () => { countRef.current += 1; };
      return <Pressable onPress={onPress} />;
    }`,
  ],
  invalid: [
    {
      code: `function useInterval(onTick, ms) {
        const onTickRef = useRef(onTick);
        useEffect(() => { onTickRef.current = onTick; });
        useEffect(() => {
          const id = setInterval(() => onTickRef.current(), ms);
          return () => clearInterval(id);
        }, [ms]);
      }`,
      errors: [ERROR],
    },
    {
      code: `function useSocket(onMessage, onClose) {
        const onMessageRef = useRef(onMessage);
        const onCloseRef = useRef(onClose);
        useLayoutEffect(() => {
          onMessageRef.current = onMessage;
          onCloseRef.current = onClose;
        });
        useEffect(() => {
          const socket = connect();
          socket.on('message', (data) => onMessageRef.current(data));
          socket.on('close', () => onCloseRef.current());
          return () => socket.close();
        }, []);
      }`,
      errors: [ERROR, ERROR],
    },
  ],
});
