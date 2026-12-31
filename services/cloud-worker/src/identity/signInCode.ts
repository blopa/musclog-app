import type { SignedInAs } from '../accounts';
import type { Ctx } from '../context';
import { DocumentCipher } from '../documentCipher';
import { fromHex, hex } from '../encoding';
import { ApiError } from '../http';
import { CODE_LIFETIME_MS, type PhonePurpose, signInTickets } from './tickets';

const SIGNED_IN = { kind: 'ticket', key: 'signed-in' };

const cipherOf = ({ env }: Ctx) => new DocumentCipher(env.DOCUMENT_KEY_SECRET, 'sign-in-codes');

export async function issueCode(
  ctx: Ctx,
  purpose: PhonePurpose,
  signedIn: SignedInAs
): Promise<string> {
  const sealedSignIn = hex(await cipherOf(ctx).seal(SIGNED_IN, signedIn));
  return signInTickets(ctx).issue('code', { purpose, sealedSignIn }, CODE_LIFETIME_MS);
}

export async function readCode<T extends PhonePurpose['type']>(
  ctx: Ctx,
  type: T,
  code: string
): Promise<{ purpose: Extract<PhonePurpose, { type: T }>; signedIn: SignedInAs }> {
  const pending = await signInTickets(ctx).peek('code', code);

  if (pending?.purpose.type !== type) {
    throw new ApiError('link_expired');
  }

  return {
    purpose: pending.purpose as Extract<PhonePurpose, { type: T }>,
    signedIn: await cipherOf(ctx).open<SignedInAs>(SIGNED_IN, fromHex(pending.sealedSignIn)),
  };
}

export async function useUpCode(ctx: Ctx, code: string): Promise<void> {
  if (!(await signInTickets(ctx).take('code', code))) {
    throw new ApiError('link_expired');
  }
}
