import {
  premiumFailureReport,
  type PremiumReportDetail,
  type PremiumStage,
} from '@/utils/premium/premiumReport';
import type { PremiumActionFailure } from '@/utils/premium/premiumState';
import { reportMessage } from '@/utils/sentry';

export function reportPremiumFailure(
  stage: PremiumStage,
  failure: PremiumActionFailure,
  detail?: PremiumReportDetail
): void {
  const report = premiumFailureReport(stage, failure, detail);

  if (!report) {
    return;
  }

  reportMessage(report.message, {
    level: report.level,
    tags: report.tags,
    fingerprint: report.fingerprint,
  });
}
