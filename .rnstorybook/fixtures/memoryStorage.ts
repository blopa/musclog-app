// Dev-only storage. No production AsyncStorage or SecureStore is imported.
const rows = new Map<string, string>();

export async function getItem(key: string) {
  return rows.get(key) ?? null;
}

export async function setItem(key: string, value: string) {
  rows.set(key, value);
}

export async function removeItem(key: string) {
  rows.delete(key);
}

export async function clear() {
  rows.clear();
}

export async function getAllKeys() {
  return [...rows.keys()];
}

export async function multiGet(keys: readonly string[]) {
  return keys.map((key) => [key, rows.get(key) ?? null] as const);
}

export async function multiSet(entries: readonly (readonly [string, string])[]) {
  entries.forEach(([key, value]) => rows.set(key, value));
}

export async function multiRemove(keys: readonly string[]) {
  keys.forEach((key) => rows.delete(key));
}

export async function mergeItem(key: string, value: string) {
  const prior = rows.get(key);
  rows.set(key, JSON.stringify({ ...(prior ? JSON.parse(prior) : {}), ...JSON.parse(value) }));
}

export async function multiMerge(entries: readonly (readonly [string, string])[]) {
  await Promise.all(entries.map(([key, value]) => mergeItem(key, value)));
}

export const getItemAsync = getItem;
export const setItemAsync = setItem;
export const deleteItemAsync = removeItem;
export async function isAvailableAsync() {
  return true;
}

export default {
  getItem,
  setItem,
  removeItem,
  clear,
  getAllKeys,
  multiGet,
  multiSet,
  multiRemove,
  mergeItem,
  multiMerge,
};
