import { cloudBaseUrl } from '@/utils/cloud/cloudBaseUrl';
import { isPremiumUiEnabled } from '@/utils/premium/premiumUiFlag';

export const isCloudAvailable = (): boolean => cloudBaseUrl() !== null && isPremiumUiEnabled();
