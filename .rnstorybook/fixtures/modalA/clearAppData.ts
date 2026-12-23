import { action } from 'storybook/actions';

export async function clearAllAppData(): Promise<void> {
  action('Clear all data (preview only)')();
}
