const { spawn } = require('child_process');

// Expo closes its watchers and schedules its own exit after the export completes.
const child = spawn(
  process.execPath,
  [require.resolve('expo/bin/cli'), 'export', '--platform', 'web'],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'production',
      // Static rendering every page in every language needs more than Node's default heap.
      NODE_OPTIONS: process.env.NODE_OPTIONS ?? '--max-old-space-size=8192',
    },
  }
);

child.on('error', (err) => {
  console.error('[export-web-wrapper] Error spawning process:', err);
  process.exit(1);
});

child.on('close', (code) => {
  process.exit(code ?? 1);
});
