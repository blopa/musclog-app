import { useState } from 'react';

import { connectPhone, type SignedIn, signInToCloud } from '@/services/cloud/cloudAccount';
import { asCloudError, type CloudError } from '@/services/cloud/cloudClient';
import type { CloudPhone } from '@/utils/cloud/apiContract';

export type CloudLinkStep =
  | { name: 'idle' }
  | { name: 'signingIn' }
  | { name: 'connecting' }
  | { name: 'choosingPhone'; signedIn: SignedIn; phones: CloudPhone[] };

const IDLE: CloudLinkStep = { name: 'idle' };

export function useCloudLink() {
  const [step, setStep] = useState<CloudLinkStep>(IDLE);
  const [failure, setFailure] = useState<CloudError | null>(null);

  const connect = async (signedIn: SignedIn, replacePhoneId?: string): Promise<void> => {
    setStep({ name: 'connecting' });

    try {
      await connectPhone(signedIn, replacePhoneId);
      setStep(IDLE);
    } catch (error) {
      const problem = asCloudError(error, 'cloud.connect');

      if (problem.failure === 'device_limit') {
        setStep({ name: 'choosingPhone', signedIn, phones: problem.phones });
      } else {
        setFailure(problem);
        setStep(IDLE);
      }
    }
  };

  const start = async (): Promise<void> => {
    setFailure(null);
    setStep({ name: 'signingIn' });

    try {
      const signedIn = await signInToCloud();

      if (signedIn) {
        await connect(signedIn);
      } else {
        setStep(IDLE);
      }
    } catch (error) {
      setFailure(asCloudError(error, 'cloud.signIn'));
      setStep(IDLE);
    }
  };

  return { step, failure, start, connect };
}
