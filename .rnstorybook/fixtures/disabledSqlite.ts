// SQLite access would open files outside the preview. Storybook uses Loki memory only.
function blocked(): never {
  throw new Error('SQLite is disabled in Storybook. Use synthetic preview data.');
}

export const openDatabaseSync = blocked;
export const openDatabaseAsync = async () => blocked();
export const deleteDatabaseSync = blocked;
export const deleteDatabaseAsync = async () => blocked();
export const SQLiteProvider = blocked;
export const useSQLiteContext = blocked;
