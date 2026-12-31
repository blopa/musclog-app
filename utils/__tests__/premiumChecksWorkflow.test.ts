import { itKeepsChecksOnly, readWorkflowCode, scriptInvocations } from './helpers/checksWorkflow';

const WORKFLOW = '.github/workflows/premium-checks.yml';

describe('premium-checks workflow (checks only, never an apply or a deploy)', () => {
  itKeepsChecksOnly({
    workflow: WORKFLOW,
    packageDir: 'services/premium-worker',
    infraDir: 'infra/premium',
    deployScript: 'scripts/premium-deploy.sh',
    shellchecked: [
      'scripts/premium-deploy.sh',
      'scripts/premium-upstream.sh',
      'scripts/lib/worker-release-common.sh',
    ],
    triggerPaths: [
      'scripts/lib/worker-release-common.sh',
      'services/premium-worker/**',
      'infra/premium/**',
      'scripts/premium-deploy.sh',
      'scripts/premium-upstream.sh',
      'docs/PREMIUM_WORKER.md',
    ],
    forbidden: [
      ['OpenRouter', /OPENROUTER/i],
      ['RevenueCat', /REVENUECAT/i],
    ],
  });

  it('runs scripts/premium-upstream.sh only as a dry run, never with --yes', () => {
    const invocations = scriptInvocations(
      readWorkflowCode(WORKFLOW),
      'scripts/premium-upstream.sh'
    );

    expect(invocations).toHaveLength(2);
    expect(invocations.some((line) => /\bstaging status --dry-run$/.test(line.trim()))).toBe(true);
    expect(invocations.some((line) => /\bproduction status --dry-run$/.test(line.trim()))).toBe(
      true
    );
    expect(invocations.some((line) => /--yes|--consent-ready/.test(line))).toBe(false);
  });
});
