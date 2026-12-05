type Stores = typeof import('../modelStore.web');

function loadStores(routerUrl: string | null): Stores {
  let stores!: Stores;
  jest.isolateModules(() => {
    jest.doMock('../devWebBridge', () => ({
      isDevWebLocalModel: () => true,
      devLocalModelBaseUrl: () => 'http://localhost:8080',
      devVoiceRouterBaseUrl: () => routerUrl,
    }));
    stores = require('../modelStore.web');
  });

  return stores;
}

describe('modelStore.web dev bridge', () => {
  afterEach(() => {
    jest.resetModules();
  });

  it('reports the voice router as ready when a router URL is set', () => {
    const { localRouterStore } = loadStores('http://localhost:8090');

    const snapshot = localRouterStore.getSnapshot();

    expect(snapshot.supported).toBe(true);
    expect(snapshot.state.kind).toBe('ready');
  });

  it('reports the voice router as not installed without a router URL, while the language model stays ready', () => {
    const { localRouterStore, localModelStore } = loadStores(null);

    expect(localRouterStore.getSnapshot()).toMatchObject({
      supported: false,
      state: { kind: 'notInstalled' },
    });
    expect(localModelStore.getSnapshot().state.kind).toBe('ready');
  });
});
