import { RuleTester } from 'eslint';

const rule = require('../close-host-after-nested-modals');

const tester = new RuleTester({
  languageOptions: {
    parser: require('@typescript-eslint/parser'),
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

const ERROR = { messageId: 'direct' };

tester.run('close-host-after-nested-modals', rule, {
  valid: [
    `function Host({ onClose }) {
      return <FullScreenModal onClose={onClose}><Body /></FullScreenModal>;
    }`,
    `function Host({ onClose }) {
      const nested = useCloseAfterNestedModals(onClose);
      return (
        <FullScreenModal onClose={onClose}>
          <NestedModalScope closer={nested}>
            <ConfirmationModal onConfirm={() => nested.closeAfterNested()} />
          </NestedModalScope>
        </FullScreenModal>
      );
    }`,
    `function Host({ onClose, onDone }) {
      return (
        <FullScreenModal onClose={onClose}>
          <ConfirmationModal onConfirm={onDone} onClose={() => setOpen(false)} />
        </FullScreenModal>
      );
    }`,
    `function Screen({ onSave }) {
      return <FullScreenModal><ConfirmationModal onConfirm={onSave} /></FullScreenModal>;
    }`,
  ],
  invalid: [
    {
      code: `function Host({ onClose }) {
        return (
          <FullScreenModal onClose={onClose}>
            <FoodMealTrackingDetailsModal onFoodTracked={onClose} />
          </FullScreenModal>
        );
      }`,
      errors: [ERROR],
    },
    {
      code: `function Host({ onClose }) {
        return (
          <FullScreenModal onClose={onClose}>
            <ConfirmationModal onConfirm={() => { setOpen(false); onClose(); }} />
          </FullScreenModal>
        );
      }`,
      errors: [ERROR],
    },
    {
      code: `function Host({ onClose }) {
        const handleClose = useCallback(() => { reset(); onClose(); }, [onClose]);
        const handleLog = async () => { await save(); handleClose(); };
        return (
          <SmartCameraShell onClose={handleClose}>
            {review ? <LogMealModal onLogMeal={handleLog} /> : null}
          </SmartCameraShell>
        );
      }`,
      errors: [ERROR],
    },
  ],
});
