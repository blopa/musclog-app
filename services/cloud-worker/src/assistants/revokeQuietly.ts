import type { Ctx } from '../context';

export async function revokeQuietly(
  ctx: Ctx,
  accountId: string,
  assistantId?: string
): Promise<void> {
  try {
    await ctx.deps.assistantGateway(ctx).revoke(accountId, assistantId);
  } catch {
    ctx.deps.log({
      route: 'assistants/revoke',
      status: 502,
      code: 'grants_not_revoked',
      severity: 'error',
    });
  }
}
