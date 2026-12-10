// Manual mock for `react-native-health-connect`. Since 5.0.0 its entry point evaluates
// `TurboModuleRegistry.getEnforcing('HealthConnect')` at import time on every platform, which
// throws outside an Android binary. Tests that need specific answers still pass their own factory.
const constants = jest.requireActual('react-native-health-connect/lib/commonjs/constants');

module.exports = {
  ...constants,
  aggregateRecord: jest.fn().mockResolvedValue({}),
  deleteRecordsByTimeRange: jest.fn().mockResolvedValue(undefined),
  deleteRecordsByUuids: jest.fn().mockResolvedValue(undefined),
  getGrantedPermissions: jest.fn().mockResolvedValue([]),
  getSdkStatus: jest.fn().mockResolvedValue(constants.SdkAvailabilityStatus.SDK_UNAVAILABLE),
  initialize: jest.fn().mockResolvedValue(false),
  insertRecords: jest.fn().mockResolvedValue([]),
  openHealthConnectDataManagement: jest.fn(),
  openHealthConnectSettings: jest.fn(),
  readRecords: jest.fn().mockResolvedValue({ records: [] }),
  requestPermission: jest.fn().mockResolvedValue([]),
  revokeAllPermissions: jest.fn().mockResolvedValue(undefined),
};
