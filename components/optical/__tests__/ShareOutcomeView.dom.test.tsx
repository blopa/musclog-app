import { render, screen } from '@testing-library/react';

import { ShareOutcomeView } from '@/components/optical/ShareOutcomeView';

const mockLoggyPose = jest.fn();

jest.mock('@/components/LoggyPose', () => ({
  LoggyPose: (props: unknown) => {
    mockLoggyPose(props);
    return null;
  },
}));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => ({ skin: {} }) }));
jest.mock('platework/src/theme/skin', () => ({ isPlated: () => false }));

beforeEach(() => {
  jest.clearAllMocks();
});

describe('ShareOutcomeView', () => {
  it('renders the title and message', () => {
    render(
      <ShareOutcomeView message="Nothing was saved." pose="shrug" title="Couldn't open this" />
    );

    expect(screen.getByText("Couldn't open this")).toBeTruthy();
    expect(screen.getByText('Nothing was saved.')).toBeTruthy();
  });

  it('renders its children below the message', () => {
    render(
      <ShareOutcomeView message="Message" pose="shrug" title="Title">
        <button type="button">Try again</button>
      </ShareOutcomeView>
    );

    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('passes the given pose to Loggy', () => {
    render(<ShareOutcomeView message="Message" pose="shrug" title="Title" />);

    expect(mockLoggyPose).toHaveBeenCalledWith(expect.objectContaining({ pose: 'shrug' }));
  });
});
