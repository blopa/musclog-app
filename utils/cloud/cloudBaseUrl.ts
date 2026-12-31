export function cloudBaseUrl(): string | null {
  const url = process.env.EXPO_PUBLIC_CLOUD_BASE_URL;

  if (!url) {
    return null;
  }

  return url.startsWith('https://') || (__DEV__ && url.startsWith('http://')) ? url : null;
}
