import * as Sentry from '@sentry/cloudflare';
import { WorkerEntrypoint } from 'cloudflare:workers';
import { buildCtx, createApp, loadConfig } from './app';
import {
  ENTITLEMENT_ROUTE,
  entitlementForLineage,
  entitlementForSession,
  type CloudEntitlement,
} from './cloudEntitlements';
import type { Ctx } from './context';
import { defaultDeps } from './deps';
import type { Env } from './env';
import { consoleLogger } from './log';
import { sentryLogger } from './logReport';
import { sentryOptions } from './sentry';

class Entitlements extends WorkerEntrypoint<Env> {
  verifySession(token: string): Promise<CloudEntitlement> {
    return this.answer((ctx) => entitlementForSession(ctx, token));
  }

  checkLineage(lineageKey: string): Promise<CloudEntitlement> {
    return this.answer((ctx) => entitlementForLineage(ctx, lineageKey));
  }

  private async answer(run: (ctx: Ctx) => Promise<CloudEntitlement>): Promise<CloudEntitlement> {
    try {
      const parsed = loadConfig(this.env);
      if (!parsed.ok) {
        sentryLogger(consoleLogger()).log({
          route: ENTITLEMENT_ROUTE,
          status: 503,
          code: 'config_invalid',
          severity: 'high',
        });
        return { status: 'unavailable' };
      }
      return await run(buildCtx(this.env, this.ctx, parsed.config, defaultDeps));
    } catch (e) {
      Sentry.captureException(e, { tags: { route: ENTITLEMENT_ROUTE, code: 'internal' } });
      consoleLogger().log({
        route: ENTITLEMENT_ROUTE,
        status: 500,
        code: 'internal',
        severity: 'error',
      });
      return { status: 'unavailable' };
    }
  }
}

export const CloudEntitlements = Sentry.withSentry(sentryOptions, Entitlements);

export default Sentry.withSentry(sentryOptions, createApp());
