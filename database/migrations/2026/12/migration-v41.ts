import { addColumns, createTable } from '@nozbe/watermelondb/Schema/migrations';

const migrationV41 = {
  toVersion: 41,
  steps: [
    addColumns({
      table: 'ble_devices',
      columns: [
        { name: 'kind', type: 'string', isOptional: true },
        { name: 'adapter', type: 'string', isOptional: true },
        { name: 'settings_json', type: 'string', isOptional: true },
      ],
    }),
    createTable({
      name: 'scale_readings',
      columns: [
        { name: 'ble_device_id', type: 'string', isIndexed: true },
        { name: 'measured_at', type: 'number', isIndexed: true },
        { name: 'timezone', type: 'string' },
        { name: 'payload', type: 'string' },
        { name: 'memory_key', type: 'string', isOptional: true, isIndexed: true },
        { name: 'status', type: 'string' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),
    addColumns({
      table: 'user_metrics',
      columns: [{ name: 'scale_reading_id', type: 'string', isOptional: true, isIndexed: true }],
    }),
  ],
};

export default migrationV41;
