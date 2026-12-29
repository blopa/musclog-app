import { fireEvent, render } from '@testing-library/react';
import type { SelectorOption } from 'platework/src/components/OptionsMultiSelector/utils';
import { OptionsSelector } from 'platework/src/components/OptionsSelector';
import type { ReactNode } from 'react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: jest.fn(() => false) }));
jest.mock('lucide-react-native', () => {
  const icon = (name: string) => () => require('react').createElement('svg', { 'data-icon': name });

  return new Proxy(
    { __esModule: true },
    {
      get: (target, name) =>
        name in target ? target[name as keyof typeof target] : icon(String(name)),
    }
  );
});
jest.mock('platework/src/utils/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return { __esModule: true, default: host('svg'), Path: host('path') };
});

const mockedTheme = jest.mocked(useTheme);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];

function FakeIcon() {
  return <svg data-icon="Fake" />;
}

const options: SelectorOption<string>[] = [
  {
    id: 'kg',
    label: 'Kilograms',
    description: 'Metric weights',
    icon: FakeIcon,
    iconBgColor: '#000',
    iconColor: '#fff',
  },
  {
    id: 'lbs',
    label: 'Pounds',
    description: 'Imperial weights',
    icon: FakeIcon,
    iconBgColor: '#000',
    iconColor: '#fff',
    imageUrl: 'https://example.com/lbs.png',
  },
];

describe('OptionsSelector on the flat skin', () => {
  it('renders radios and calls onSelect with the id', () => {
    mockedTheme.mockReturnValue(depth);
    const onSelect = jest.fn();
    const { getAllByRole } = render(
      <OptionsSelector title="Units" options={options} selectedId="kg" onSelect={onSelect} />
    );

    const radios = getAllByRole('radio');
    expect(radios).toHaveLength(2);
    fireEvent.click(radios[1]);
    expect(onSelect).toHaveBeenCalledWith('lbs');
  });
});

describe('OptionsSelector on the memphis skin', () => {
  it('renders labelled radios whose checked state follows selectedId', () => {
    mockedTheme.mockReturnValue(retro);
    const { getByRole } = render(
      <OptionsSelector title="Units" options={options} selectedId="lbs" onSelect={jest.fn()} />
    );

    const kg = getByRole('radio', { name: 'Kilograms' });
    const lbs = getByRole('radio', { name: 'Pounds' });
    expect(kg.getAttribute('aria-checked')).toBe('false');
    expect(lbs.getAttribute('aria-checked')).toBe('true');
  });

  it('calls onSelect with the id when a radio is clicked', () => {
    mockedTheme.mockReturnValue(retro);
    const onSelect = jest.fn();
    const { getByRole } = render(
      <OptionsSelector title="Units" options={options} selectedId="kg" onSelect={onSelect} />
    );

    fireEvent.click(getByRole('radio', { name: 'Pounds' }));

    expect(onSelect).toHaveBeenCalledWith('lbs');
  });

  it('draws the photo for an option with imageUrl and the icon for one without', () => {
    mockedTheme.mockReturnValue(retro);
    const { container } = render(
      <OptionsSelector title="Units" options={options} selectedId="kg" onSelect={jest.fn()} />
    );

    expect(container.querySelector('img[src="https://example.com/lbs.png"]')).not.toBeNull();
    expect(container.querySelector('[data-icon="Fake"]')).not.toBeNull();
  });

  it('draws the check glyph only on the selected radio', () => {
    mockedTheme.mockReturnValue(retro);
    const { getByRole } = render(
      <OptionsSelector title="Units" options={options} selectedId="kg" onSelect={jest.fn()} />
    );

    expect(
      getByRole('radio', { name: 'Kilograms' }).querySelector('[data-icon="Check"]')
    ).not.toBeNull();
    expect(getByRole('radio', { name: 'Pounds' }).querySelector('[data-icon="Check"]')).toBeNull();
  });
});
