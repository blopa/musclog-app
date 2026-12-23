import { Linking, Platform } from 'react-native';
import { action } from 'storybook/actions';

import { PREVIEW_STORAGE_KEY } from '@/.rnstorybook/storyFrame';
import { withExpoBaseUrl } from '@/utils/withExpoBaseUrl';

// All direct DOM storage used by app/website helpers must be ephemeral too.
// Preserve only Storybook's own preview-choice key; clear() must never wipe the origin.
function isolateBrowserStorage() {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof Storage === 'undefined') {
    return;
  }

  const proto = Storage.prototype;
  const originalGet = proto.getItem;
  const originalSet = proto.setItem;
  const originalRemove = proto.removeItem;
  const data = new WeakMap<Storage, Map<string, string>>();
  const store = (storage: Storage) => {
    let rows = data.get(storage);
    if (!rows) {
      rows = new Map();
      data.set(storage, rows);
    }

    return rows;
  };

  const persistent = (storage: Storage, key: string) => {
    try {
      return storage === window.localStorage && key === PREVIEW_STORAGE_KEY;
    } catch {
      return false;
    }
  };

  proto.getItem = function (key) {
    return persistent(this, key)
      ? originalGet.call(this, key)
      : (store(this).get(String(key)) ?? null);
  };

  proto.setItem = function (key, value) {
    if (persistent(this, key)) {
      originalSet.call(this, key, value);
    } else {
      store(this).set(String(key), String(value));
    }
  };

  proto.removeItem = function (key) {
    if (persistent(this, key)) {
      originalRemove.call(this, key);
    } else {
      store(this).delete(String(key));
    }
  };

  proto.clear = function () {
    store(this).clear();
    if (persistent(this, PREVIEW_STORAGE_KEY)) {
      originalRemove.call(this, PREVIEW_STORAGE_KEY);
    }
  };

  proto.key = function (index) {
    return [...store(this).keys()][index] ?? null;
  };
}

// Storybook examples must not invoke actual external services or follow real
// links. Fetch permits only local bundle assets, never an app/backend endpoint.
export function installPreviewSafety() {
  isolateBrowserStorage();
  const request = globalThis.fetch?.bind(globalThis);
  if (request) {
    globalThis.fetch = (input, init) => {
      const url =
        typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const parsed = new URL(url, window.location.href);
        if (
          parsed.origin === window.location.origin &&
          [withExpoBaseUrl('/assets/'), withExpoBaseUrl('/_expo/')].some((prefix) =>
            parsed.pathname.startsWith(prefix)
          )
        ) {
          return request(input, init);
        }
      }

      action('Network request blocked in Storybook')(url);
      return Promise.reject(new Error('External requests are disabled in Storybook previews.'));
    };
  }

  Linking.openURL = async (url: string) => {
    action('Open link (preview only)')(url);
    return undefined;
  };

  Linking.canOpenURL = async () => false;
}

installPreviewSafety();
