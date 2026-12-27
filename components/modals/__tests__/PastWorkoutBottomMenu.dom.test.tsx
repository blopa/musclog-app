import { render, screen } from '@testing-library/react';

import { PastWorkoutBottomMenu } from '@/components/modals/PastWorkoutBottomMenu';

jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ colors: { accent: { primary: '#000' }, text: { primary: '#111' } } }),
}));
jest.mock('lucide-react-native', () => ({
  List: () => null,
  Pencil: () => null,
  Share2: () => null,
  Sparkles: () => null,
  Trash2: () => null,
}));
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({ items }: { items: { title: string }[] }) => (
    <div>
      {items.map((item) => (
        <span key={item.title}>{item.title}</span>
      ))}
    </div>
  ),
}));

const baseProps = {
  visible: true,
  onClose: jest.fn(),
  workoutName: 'Push day',
};

describe('PastWorkoutBottomMenu', () => {
  it('omits the AI feedback item when onGetFeedback is not given', () => {
    render(<PastWorkoutBottomMenu {...baseProps} />);

    expect(screen.queryByText('workoutDetails.getFeedback')).toBeNull();
  });

  it('shows the AI feedback item when onGetFeedback is given', () => {
    render(<PastWorkoutBottomMenu {...baseProps} onGetFeedback={jest.fn()} />);

    expect(screen.getByText('workoutDetails.getFeedback')).toBeTruthy();
  });
});
