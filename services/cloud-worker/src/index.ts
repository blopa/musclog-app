import { createApp } from './app';
import { defaultDeps } from './deps';
import type { Env } from './env';
import { runMaintenance } from './maintenance';

const app = createApp(defaultDeps);

export default {
  fetch: (request, env, execution) => app.fetch(request, env, execution),
  scheduled: (_controller, env) => runMaintenance({ env, deps: defaultDeps(env) }),
} satisfies ExportedHandler<Env>;
