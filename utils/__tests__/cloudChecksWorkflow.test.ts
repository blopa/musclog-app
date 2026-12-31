import { itKeepsChecksOnly } from './helpers/checksWorkflow';

describe('cloud-checks workflow (checks only, never an apply or a deploy)', () => {
  itKeepsChecksOnly({
    workflow: '.github/workflows/cloud-checks.yml',
    packageDir: 'services/cloud-worker',
    infraDir: 'infra/cloud',
    deployScript: 'scripts/cloud-deploy.sh',
    shellchecked: ['scripts/cloud-deploy.sh', 'scripts/lib/worker-release-common.sh'],
    triggerPaths: [
      'scripts/lib/worker-release-common.sh',
      'services/cloud-worker/**',
      'infra/cloud/**',
      'scripts/cloud-deploy.sh',
      'docs/CLOUD_WORKER.md',
      'utils/cloud/**',
      'constants/nutrition.ts',
      'utils/carbsConvention.ts',
    ],
    forbidden: [
      ['the document key', /DOCUMENT_KEY/i],
      ['the identity key', /IDENTITY_HMAC/i],
      ['a Google client secret', /GOOGLE_CLIENT/i],
      ['an Apple private key', /APPLE_PRIVATE/i],
    ],
  });
});
