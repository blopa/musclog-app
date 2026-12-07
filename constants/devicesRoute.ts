export const DEVICES_ROUTE = '/app/devices';

export const DEVICE_ADD_ROUTE = '/app/devices/add';

export const deviceDetailRoute = (recordId: string) => `${DEVICES_ROUTE}/${recordId}` as const;

export const deviceSetUpAgainRoute = (recordId: string) =>
  `${DEVICE_ADD_ROUTE}?replace=${recordId}` as const;
