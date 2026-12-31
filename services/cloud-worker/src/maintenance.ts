import { type AccountRow, Accounts } from './accounts';
import { Assistants } from './assistants/assistants';
import type { Ctx } from './context';
import { signInTickets } from './identity/tickets';
import { logUnexpected } from './log';

const CHECKS_PER_RUN = 20;
const DELETIONS_PER_RUN = 5;

async function eachOnItsOwn(
  ctx: Ctx,
  accounts: readonly AccountRow[],
  run: (account: AccountRow) => Promise<unknown>
): Promise<void> {
  for (const account of accounts) {
    try {
      await run(account);
    } catch (error) {
      logUnexpected(ctx.deps.log, 'maintenance', error);
    }
  }
}

export async function runMaintenance(ctx: Ctx): Promise<void> {
  const accounts = new Accounts(ctx);
  await signInTickets(ctx).clearExpired();
  await new Assistants(ctx.env.DB, ctx.deps.now).forgetUnused();

  await eachOnItsOwn(ctx, await accounts.endingSubscriptions(CHECKS_PER_RUN), (account) =>
    accounts.checkWithIron(account)
  );
  await eachOnItsOwn(ctx, await accounts.pastRetention(DELETIONS_PER_RUN), async (account) => {
    if ((await accounts.checkWithIron(account)) === 'lapsed') {
      await accounts.delete(account.id);
    }
  });
}
