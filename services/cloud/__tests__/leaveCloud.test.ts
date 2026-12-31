import { handleError } from '@/utils/handleError';

import { cloudClient, CloudError } from '../cloudClient';
import { deleteCloudCredential, readCloudCredential } from '../cloudCredential';
import { isCloudOn, startCloudState } from '../cloudState';
import { leaveCloud } from '../leaveCloud';

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('../cloudCredential', () => ({
  readCloudCredential: jest.fn(),
  deleteCloudCredential: jest.fn(async () => {}),
}));

const removePhone = jest.spyOn(cloudClient, 'removePhone');
const flush = () => new Promise((resolve) => setImmediate(resolve));

beforeEach(async () => {
  jest.clearAllMocks();
  removePhone.mockResolvedValue({ deleted: true });
  jest.mocked(readCloudCredential).mockResolvedValue({ token: 'token', phoneId: 'phone' });
  await startCloudState();
});

describe('leaveCloud', () => {
  it('turns off and drops the credential without waiting for the network', async () => {
    removePhone.mockReturnValue(new Promise(() => {}));

    await leaveCloud();

    expect(isCloudOn()).toBe(false);
    expect(deleteCloudCredential).toHaveBeenCalled();
    expect(removePhone).toHaveBeenCalledWith('token', 'phone');
  });

  it('stays silent when the removal is offline', async () => {
    removePhone.mockRejectedValue(new CloudError('offline'));

    await leaveCloud();
    await flush();

    expect(handleError).not.toHaveBeenCalled();
  });

  it('reports an unexpected removal failure', async () => {
    const broken = new Error('broken');
    removePhone.mockRejectedValue(broken);

    await leaveCloud();
    await flush();

    expect(handleError).toHaveBeenCalledWith(broken, 'cloud.leave', { showSnackbar: false });
  });

  it('calls nothing without a credential', async () => {
    jest.mocked(readCloudCredential).mockResolvedValue(null);

    await leaveCloud();

    expect(isCloudOn()).toBe(false);
    expect(deleteCloudCredential).not.toHaveBeenCalled();
    expect(removePhone).not.toHaveBeenCalled();
  });
});
