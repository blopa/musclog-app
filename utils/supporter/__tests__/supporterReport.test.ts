import { supporterFailureReport } from '@/utils/supporter/supporterReport';

describe('supporterFailureReport', () => {
  it.each([
    ['cancelled'],
    ['pending'],
    ['network'],
    ['not_allowed'],
    ['nothing_found'],
    ['busy'],
  ] as const)('does not report %s', (failure) => {
    expect(supporterFailureReport('purchase', failure, '1')).toBeNull();
  });

  it('reports device_key and failed as errors', () => {
    expect(supporterFailureReport('purchase', 'device_key')).toMatchObject({ level: 'error' });
    expect(supporterFailureReport('purchase', 'failed')).toMatchObject({ level: 'error' });
  });

  it('reports not_available as a warning', () => {
    expect(supporterFailureReport('offer', 'not_available')).toMatchObject({ level: 'warning' });
  });

  it('carries only the stage, failure and store error code as tags', () => {
    const report = supporterFailureReport('restore', 'failed', '99');

    expect(report).toEqual({
      message: 'supporter-restore-failed',
      level: 'error',
      tags: { supporter_stage: 'restore', supporter_failure: 'failed', store_error_code: '99' },
      fingerprint: ['supporter', 'restore', 'failed'],
    });
  });

  it('omits the store code tag when there is none', () => {
    const report = supporterFailureReport('check', 'device_key');

    expect(report?.tags).toEqual({ supporter_stage: 'check', supporter_failure: 'device_key' });
    expect(report?.tags).not.toHaveProperty('store_error_code');
  });

  it.each(['2', '5', '16'])(
    'does not report a store problem, refusal or backend error (%s)',
    (code) => {
      expect(supporterFailureReport('offer', 'failed', code)).toBeNull();
      expect(supporterFailureReport('purchase', 'failed', code)).toBeNull();
    }
  );
});
