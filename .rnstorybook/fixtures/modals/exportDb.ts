export async function dumpDatabase() {
  return JSON.stringify({ storybook: true, data: {} });
}
