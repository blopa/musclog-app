import { action } from 'storybook/actions';

export async function authenticateForDangerousAction(promptMessage: string): Promise<boolean> {
  action('Dangerous action authentication cancelled in catalogue')(promptMessage);
  return false;
}
