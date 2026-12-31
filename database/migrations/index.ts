import { schemaMigrations } from '@nozbe/watermelondb/Schema/migrations';

import migrationV2 from '@/database/migrations/2026/04/migration-v2';
import migrationV3 from '@/database/migrations/2026/04/migration-v3';
import migrationV4 from '@/database/migrations/2026/04/migration-v4';
import migrationV5 from '@/database/migrations/2026/04/migration-v5';
import migrationV6 from '@/database/migrations/2026/04/migration-v6';
import migrationV7 from '@/database/migrations/2026/04/migration-v7';
import migrationV8 from '@/database/migrations/2026/04/migration-v8';
import migrationV9 from '@/database/migrations/2026/04/migration-v9';
import migrationV10 from '@/database/migrations/2026/04/migration-v10';
import migrationV11 from '@/database/migrations/2026/04/migration-v11';
import migrationV12 from '@/database/migrations/2026/04/migration-v12';
import migrationV13 from '@/database/migrations/2026/04/migration-v13';
import migrationV14 from '@/database/migrations/2026/04/migration-v14';
import migrationV15 from '@/database/migrations/2026/05/migration-v15';
import migrationV16 from '@/database/migrations/2026/05/migration-v16';
import migrationV17 from '@/database/migrations/2026/05/migration-v17';
import migrationV18 from '@/database/migrations/2026/05/migration-v18';
import migrationV19 from '@/database/migrations/2026/05/migration-v19';
import migrationV20 from '@/database/migrations/2026/06/migration-v20';
import migrationV21 from '@/database/migrations/2026/06/migration-v21';
import migrationV22 from '@/database/migrations/2026/06/migration-v22';
import migrationV23 from '@/database/migrations/2026/07/migration-v23';
import migrationV24 from '@/database/migrations/2026/08/migration-v24';
import migrationV25 from '@/database/migrations/2026/08/migration-v25';
import migrationV26 from '@/database/migrations/2026/08/migration-v26';
import migrationV27 from '@/database/migrations/2026/10/migration-v27';
import migrationV28 from '@/database/migrations/2026/10/migration-v28';
import migrationV29 from '@/database/migrations/2026/10/migration-v29';
import migrationV30 from '@/database/migrations/2026/10/migration-v30';
import migrationV31 from '@/database/migrations/2026/10/migration-v31';
import migrationV32 from '@/database/migrations/2026/10/migration-v32';
import migrationV33 from '@/database/migrations/2026/10/migration-v33';
import migrationV34 from '@/database/migrations/2026/10/migration-v34';
import migrationV35 from '@/database/migrations/2026/10/migration-v35';
import migrationV36 from '@/database/migrations/2026/10/migration-v36';
import migrationV37 from '@/database/migrations/2026/11/migration-v37';
import migrationV38 from '@/database/migrations/2026/11/migration-v38';
import migrationV39 from '@/database/migrations/2026/11/migration-v39';
import migrationV40 from '@/database/migrations/2026/12/migration-v40';
import migrationV41 from '@/database/migrations/2026/12/migration-v41';
import migrationV42 from '@/database/migrations/2026/12/migration-v42';
import migrationV43 from '@/database/migrations/2026/12/migration-v43';
import migrationV44 from '@/database/migrations/2026/12/migration-v44';
import migrationV45 from '@/database/migrations/2026/12/migration-v45';
import migrationV46 from '@/database/migrations/2026/12/migration-v46';
import migrationV47 from '@/database/migrations/2026/12/migration-v47';
import migrationV48 from '@/database/migrations/2026/12/migration-v48';
import migrationV49 from '@/database/migrations/2026/12/migration-v49';
import migrationV50 from '@/database/migrations/2026/12/migration-v50';
import migrationV51 from '@/database/migrations/2026/12/migration-v51';

export const migrations = schemaMigrations({
  migrations: [
    // Version 2: Add source column to exercises and backfill existing rows.
    // unsafeExecuteSql is ignored by the LokiJS adapter (web) — the JS fallback
    // in app/_layout.tsx covers that platform.
    migrationV2,
    migrationV3,
    migrationV4,
    migrationV5,
    migrationV6,
    migrationV7,
    migrationV8,
    migrationV9,
    migrationV10,
    migrationV11,
    migrationV12,
    migrationV13,
    migrationV14,
    migrationV15,
    migrationV16,
    migrationV17,
    migrationV18,
    migrationV19,
    migrationV20,
    migrationV21,
    migrationV22,
    migrationV23,
    migrationV24,
    migrationV25,
    migrationV26,
    migrationV27,
    migrationV28,
    migrationV29,
    migrationV30,
    migrationV31,
    migrationV32,
    migrationV33,
    migrationV34,
    migrationV35,
    migrationV36,
    migrationV37,
    migrationV38,
    migrationV39,
    migrationV40,
    migrationV41,
    migrationV42,
    migrationV43,
    migrationV44,
    migrationV45,
    migrationV46,
    migrationV47,
    migrationV48,
    migrationV49,
    migrationV50,
    migrationV51,
  ],
});
