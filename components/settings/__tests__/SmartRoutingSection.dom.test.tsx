import { render, screen } from '@testing-library/react';

import { SmartRoutingSection } from '@/components/settings/SmartRoutingSection';

let mockMemory: number | null = 8e9;
let mockArchitectures: string[] = ['arm64-v8a'];
let mockPlatform = 'android';
let mockRouter: Record<string, unknown> = {};

jest.mock('expo-device', () => ({
  get totalMemory() {
    return mockMemory;
  },
  get supportedCpuArchitectures() {
    return mockArchitectures;
  },
}));
jest.mock('react-native', () => {
  const rn = jest.requireActual('react-native');

  return Object.assign({}, rn, {
    Platform: {
      get OS() {
        return mockPlatform;
      },
    },
  });
});
jest.mock('@/hooks/useLocalModel', () => ({ useLocalModel: () => mockRouter }));
jest.mock('@/services/localModels/modelStore', () => ({
  localRouterStore: { isRouter: true },
}));
jest.mock('@/components/localModels/LocalModelCard', () => ({
  LocalModelCard: ({ variant }: { variant?: string }) => <div>{`card-${variant ?? 'main'}`}</div>,
}));

const snapshot = (kind: string, supported = true) => ({
  supported,
  state: { kind },
  projectorInstalled: false,
  updateAvailable: false,
});

describe('SmartRoutingSection', () => {
  beforeEach(() => {
    mockMemory = 8e9;
    mockArchitectures = ['arm64-v8a'];
    mockPlatform = 'android';
    mockRouter = snapshot('notInstalled');
  });

  it('shows the voice router card on an Android phone with enough RAM', () => {
    render(<SmartRoutingSection />);
    expect(screen.getByText('card-router')).toBeTruthy();
  });

  it('shows the voice router card on iOS whatever the engine', () => {
    mockPlatform = 'ios';
    render(<SmartRoutingSection />);
    expect(screen.getByText('card-router')).toBeTruthy();
  });

  it('hides it when the router store is unsupported', () => {
    mockRouter = snapshot('notInstalled', false);
    render(<SmartRoutingSection />);
    expect(screen.queryByText('card-router')).toBeNull();
  });

  it('hides it on a 2.5 GB phone when the router is not installed', () => {
    mockMemory = 2.5e9;
    render(<SmartRoutingSection />);
    expect(screen.queryByText('card-router')).toBeNull();
  });

  it('keeps it on a 2.5 GB phone when the router is already installed', () => {
    mockMemory = 2.5e9;
    mockRouter = snapshot('ready');
    render(<SmartRoutingSection />);
    expect(screen.getByText('card-router')).toBeTruthy();
  });

  it('hides it on a non-arm64 phone when the router is not installed', () => {
    mockArchitectures = ['x86_64'];
    render(<SmartRoutingSection />);
    expect(screen.queryByText('card-router')).toBeNull();
  });
});
