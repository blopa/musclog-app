import { withExpoBaseUrl } from '@/utils/withExpoBaseUrl';

export function isProduction() {
  return !__DEV__;
}

export function restoreReloadTarget(pathname: string): null | string {
  return /(^|\/)onboarding(\/|$)/.test(pathname) ? withExpoBaseUrl('/app') : null;
}

export async function reloadApp() {
  const target = restoreReloadTarget(window.location.pathname);

  if (target) {
    window.location.replace(target);
    return;
  }

  window.location.reload();
}
