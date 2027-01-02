import { customAccessibilityActions } from '@/utils/customAccessibilityActions';

const event = (actionName: string) => ({ nativeEvent: { actionName } }) as never;

describe('customAccessibilityActions', () => {
  it('offers only the actions that can run, and runs the chosen one', () => {
    const more = jest.fn();
    const props = customAccessibilityActions([
      { name: 'longpress', label: 'Select', run: undefined },
      { name: 'more', label: 'More options', run: more },
    ]);

    expect(props.accessibilityActions).toEqual([{ name: 'more', label: 'More options' }]);

    props.onAccessibilityAction(event('activate'));
    expect(more).not.toHaveBeenCalled();

    props.onAccessibilityAction(event('more'));
    expect(more).toHaveBeenCalledTimes(1);
  });
});
