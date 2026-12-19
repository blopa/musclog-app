import i18n from '@/lang/lang';

export enum HealthConnectErrorCode {
  SDK_NOT_AVAILABLE = 'SDK_NOT_AVAILABLE',
  INITIALIZATION_FAILED = 'INITIALIZATION_FAILED',
  SDK_VERSION_MISMATCH = 'SDK_VERSION_MISMATCH',

  PERMISSION_DENIED = 'PERMISSION_DENIED',
  PERMISSION_REVOKED = 'PERMISSION_REVOKED',
  PERMISSION_REQUEST_FAILED = 'PERMISSION_REQUEST_FAILED',
  INSUFFICIENT_PERMISSIONS = 'INSUFFICIENT_PERMISSIONS',

  READ_FAILED = 'READ_FAILED',
  READ_TIMEOUT = 'READ_TIMEOUT',
  INVALID_TIME_RANGE = 'INVALID_TIME_RANGE',
  NO_DATA_AVAILABLE = 'NO_DATA_AVAILABLE',

  WRITE_FAILED = 'WRITE_FAILED',
  WRITE_TIMEOUT = 'WRITE_TIMEOUT',
  DUPLICATE_DATA = 'DUPLICATE_DATA',
  INVALID_DATA_FORMAT = 'INVALID_DATA_FORMAT',

  INVALID_VALUE_RANGE = 'INVALID_VALUE_RANGE',
  MISSING_REQUIRED_FIELD = 'MISSING_REQUIRED_FIELD',
  INVALID_UNIT = 'INVALID_UNIT',
  INVALID_TIMESTAMP = 'INVALID_TIMESTAMP',

  SYNC_FAILED = 'SYNC_FAILED',
  SYNC_CONFLICT = 'SYNC_CONFLICT',
  SYNC_IN_PROGRESS = 'SYNC_IN_PROGRESS',
  OFFLINE = 'OFFLINE',

  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  QUOTA_EXCEEDED = 'QUOTA_EXCEEDED',

  NETWORK_ERROR = 'NETWORK_ERROR',
  CONNECTION_TIMEOUT = 'CONNECTION_TIMEOUT',

  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

export class HealthConnectError extends Error {
  code: HealthConnectErrorCode;
  originalError?: Error;
  retryable: boolean;
  context?: Record<string, unknown>;

  constructor(
    code: HealthConnectErrorCode,
    message: string,
    options?: {
      originalError?: Error;
      retryable?: boolean;
      context?: Record<string, unknown>;
    }
  ) {
    super(message);
    this.name = 'HealthConnectError';
    this.code = code;
    this.originalError = options?.originalError;
    this.retryable = options?.retryable ?? false;
    this.context = options?.context;

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, HealthConnectError);
    }
  }

  getUserMessage(): string {
    // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
    switch (this.code) {
      case HealthConnectErrorCode.SDK_NOT_AVAILABLE:
        return i18n.t('snackbar.healthConnect.sdkNotAvailable');
      case HealthConnectErrorCode.PERMISSION_DENIED:
        return i18n.t('snackbar.healthConnect.permissionDenied');
      case HealthConnectErrorCode.PERMISSION_REVOKED:
        return i18n.t('snackbar.healthConnect.permissionRevoked');
      case HealthConnectErrorCode.INSUFFICIENT_PERMISSIONS:
        return i18n.t('snackbar.healthConnect.noPermissionsGranted');
      case HealthConnectErrorCode.OFFLINE:
        return i18n.t('snackbar.healthConnect.offline');
      case HealthConnectErrorCode.SYNC_CONFLICT:
        return i18n.t('snackbar.healthConnect.syncConflict');
      case HealthConnectErrorCode.INVALID_VALUE_RANGE:
        return i18n.t('snackbar.healthConnect.invalidValueRange');
      case HealthConnectErrorCode.RATE_LIMIT_EXCEEDED:
        return i18n.t('snackbar.healthConnect.rateLimitExceeded');
      case HealthConnectErrorCode.SYNC_IN_PROGRESS:
        return i18n.t('snackbar.healthConnect.syncInProgress');
      default:
        return i18n.t('snackbar.healthConnect.unknownError');
    }
  }

  isRetryable(): boolean {
    return this.retryable;
  }

  getRetryDelay(attemptNumber: number): number {
    if (!this.retryable) {
      return 0;
    }

    const baseDelay = 1000;
    const maxDelay = 16000;
    const delay = Math.min(baseDelay * Math.pow(2, attemptNumber - 1), maxDelay);

    const jitter = delay * 0.25 * (Math.random() * 2 - 1);
    return Math.floor(delay + jitter);
  }
}

const HEALTH_PERMISSION_ERROR_CODES = new Set<HealthConnectErrorCode>([
  HealthConnectErrorCode.PERMISSION_DENIED,
  HealthConnectErrorCode.PERMISSION_REVOKED,
  HealthConnectErrorCode.PERMISSION_REQUEST_FAILED,
  HealthConnectErrorCode.INSUFFICIENT_PERMISSIONS,
]);

export function isHealthPermissionError(error: unknown): error is HealthConnectError {
  return error instanceof HealthConnectError && HEALTH_PERMISSION_ERROR_CODES.has(error.code);
}

const NATIVE_ERROR_CODE = /^[A-Z][A-Z0-9_]{1,40}$/;

function nativeErrorCode(error: Error | undefined): string | undefined {
  const code = (error as { code?: unknown } | undefined)?.code;

  return typeof code === 'string' && NATIVE_ERROR_CODE.test(code) ? code : undefined;
}

export class HealthConnectErrorFactory {
  static sdkNotAvailable(originalError?: Error): HealthConnectError {
    return new HealthConnectError(
      HealthConnectErrorCode.SDK_NOT_AVAILABLE,
      'Health Connect SDK is not available on this device',
      { originalError, retryable: false }
    );
  }

  static permissionDenied(permissions: string[]): HealthConnectError {
    return new HealthConnectError(
      HealthConnectErrorCode.PERMISSION_DENIED,
      'Health Connect permissions were denied',
      {
        retryable: false,
        context: { deniedPermissions: permissions },
      }
    );
  }

  static permissionRevoked(permissions: string[]): HealthConnectError {
    return new HealthConnectError(
      HealthConnectErrorCode.PERMISSION_REVOKED,
      'Health Connect permissions were revoked',
      {
        retryable: false,
        context: { revokedPermissions: permissions },
      }
    );
  }

  static readFailed(recordType: string, originalError?: Error): HealthConnectError {
    const nativeCode = nativeErrorCode(originalError);

    return new HealthConnectError(
      HealthConnectErrorCode.READ_FAILED,
      nativeCode
        ? `Failed to read ${recordType} from Health Connect (${nativeCode})`
        : `Failed to read ${recordType} from Health Connect`,
      {
        originalError,
        retryable: true,
        context: nativeCode ? { recordType, nativeCode } : { recordType },
      }
    );
  }

  static writeFailed(recordType: string, originalError?: Error): HealthConnectError {
    return new HealthConnectError(
      HealthConnectErrorCode.WRITE_FAILED,
      `Failed to write ${recordType} to Health Connect`,
      {
        originalError,
        retryable: true,
        context: { recordType },
      }
    );
  }

  static invalidValueRange(
    metricType: string,
    value: number,
    range: { min: number; max: number }
  ): HealthConnectError {
    return new HealthConnectError(
      HealthConnectErrorCode.INVALID_VALUE_RANGE,
      `${metricType} value ${value} is outside valid range [${range.min}, ${range.max}]`,
      {
        retryable: false,
        context: { metricType, value, range },
      }
    );
  }

  static syncInProgress(): HealthConnectError {
    return new HealthConnectError(
      HealthConnectErrorCode.SYNC_IN_PROGRESS,
      'A sync operation is already in progress',
      { retryable: true }
    );
  }

  static offline(): HealthConnectError {
    return new HealthConnectError(
      HealthConnectErrorCode.OFFLINE,
      'Device is offline. Cannot sync health data',
      { retryable: true }
    );
  }

  static rateLimitExceeded(retryAfterMs?: number): HealthConnectError {
    return new HealthConnectError(
      HealthConnectErrorCode.RATE_LIMIT_EXCEEDED,
      'Rate limit exceeded. Too many requests to Health Connect',
      {
        retryable: true,
        context: { retryAfterMs },
      }
    );
  }

  static syncConflict(
    metricType: string,
    localValue: unknown,
    remoteValue: unknown
  ): HealthConnectError {
    return new HealthConnectError(
      HealthConnectErrorCode.SYNC_CONFLICT,
      `Sync conflict detected for ${metricType}`,
      {
        retryable: false,
        context: { metricType, localValue, remoteValue },
      }
    );
  }

  static unknownError(originalError?: Error): HealthConnectError {
    return new HealthConnectError(
      HealthConnectErrorCode.UNKNOWN_ERROR,
      'An unknown error occurred with Health Connect',
      {
        originalError,
        retryable: true,
      }
    );
  }
}

export function toHealthConnectError(error: unknown): HealthConnectError {
  return error instanceof HealthConnectError
    ? error
    : HealthConnectErrorFactory.unknownError(error as Error);
}

export const RETRY_CONFIG = {
  maxAttempts: 3,
  retryableErrors: [
    HealthConnectErrorCode.READ_FAILED,
    HealthConnectErrorCode.WRITE_FAILED,
    HealthConnectErrorCode.READ_TIMEOUT,
    HealthConnectErrorCode.WRITE_TIMEOUT,
    HealthConnectErrorCode.NETWORK_ERROR,
    HealthConnectErrorCode.CONNECTION_TIMEOUT,
    HealthConnectErrorCode.RATE_LIMIT_EXCEEDED,
    HealthConnectErrorCode.SYNC_FAILED,
    HealthConnectErrorCode.OFFLINE,
  ],
};
