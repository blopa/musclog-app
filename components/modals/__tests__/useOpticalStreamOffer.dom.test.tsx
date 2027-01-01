/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from '@testing-library/react';

import { useOpticalStreamOffer } from '@/components/modals/useOpticalStreamOffer';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/components/optical/OpticalCameraHintCard', () => ({
  OpticalCameraHintCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/modals/OpticalReceiveModal', () => ({
  OpticalReceiveModal: ({
    accept,
    onClose,
    visible,
  }: {
    accept: string;
    onClose: () => void;
    visible: boolean;
  }) => (visible ? <button onClick={onClose}>{`receiver:${accept}`}</button> : null),
}));

const onDismiss = jest.fn();
const onFinished = jest.fn();

function Host({ detected }: { detected: boolean }) {
  const { notice, receiver } = useOpticalStreamOffer({
    hostVisible: true,
    detected,
    onDismiss,
    onFinished,
  });

  return (
    <>
      {notice}
      {receiver}
    </>
  );
}

describe('useOpticalStreamOffer', () => {
  beforeEach(() => jest.clearAllMocks());

  it('offers nothing until a transfer is detected', () => {
    render(<Host detected={false} />);

    expect(screen.queryByText('opticalTransfer.probe.open')).toBeNull();
    expect(screen.queryByText(/^receiver:/)).toBeNull();
  });

  it('opens the receiver for shares only, in place of the offer, and reports when it closes', () => {
    render(<Host detected />);

    fireEvent.click(screen.getByText('opticalTransfer.probe.open'));
    expect(screen.queryByText('opticalTransfer.probe.open')).toBeNull();

    fireEvent.click(screen.getByText('receiver:share'));
    expect(screen.queryByText(/^receiver:/)).toBeNull();
    expect(onFinished).toHaveBeenCalledTimes(1);
  });
});
