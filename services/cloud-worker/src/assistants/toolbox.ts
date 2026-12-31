import type { McpServer } from '@modelcontextprotocol/server';
import type { z } from 'zod';

import { ApiError } from '../http';
import { type Log, logUnexpected } from '../log';
import { ToolError } from './toolError';

const HINTS = {
  read: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
  add: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
  change: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
  delete: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
} as const;

const REASONS: Partial<Record<ApiError['code'], string>> = {
  subscription_required:
    'Musclog Iron has ended for this person, so Musclog Cloud is paused. They can renew it in the Musclog app.',
  entitlement_unavailable: 'Musclog could not check the subscription. Try again in a minute.',
  busy: 'Musclog is busy. Try again in a few seconds.',
  cloud_full:
    'Musclog cannot store more for now. The person can still add this in the Musclog app.',
  body_too_large: 'There is too much in this day or month to add more. Nothing was changed.',
};

export interface ToolGate {
  open(writes: boolean): Promise<void>;
  log: Log;
}

interface Tool<Input extends z.ZodObject> {
  name: string;
  title: string;
  description: string;
  does: keyof typeof HINTS;
  input: Input;
  run: (input: z.output<Input>) => Promise<unknown>;
}

const text = (content: string) => [{ type: 'text' as const, text: content }];
const problem = (reason: string) => ({ isError: true, content: text(reason) });

export function addTool<Input extends z.ZodObject>(
  server: McpServer,
  gate: ToolGate,
  { name, title, description, does, input, run }: Tool<Input>
): void {
  const handle = async (args: z.output<Input>) => {
    try {
      await gate.open(does !== 'read');

      return { content: text(JSON.stringify(await run(args))) };
    } catch (error) {
      if (error instanceof ToolError) {
        return problem(error.message);
      }

      if (error instanceof ApiError) {
        gate.log({ route: `mcp/${name}`, status: error.status, code: error.code });
        return problem(REASONS[error.code] ?? 'Musclog could not do this. Try again later.');
      }

      logUnexpected(gate.log, `mcp/${name}`, error);
      return problem('Musclog could not do this. Try again later.');
    }
  };

  server.registerTool(
    name,
    {
      title,
      description,
      inputSchema: input as z.ZodObject,
      annotations: { title, ...HINTS[does], openWorldHint: false },
    },
    handle as (args: Record<string, unknown>) => ReturnType<typeof handle>
  );
}
