export interface LogEvent {
  route: string;
  status: number;
  code?: string;
  severity?: 'info' | 'error' | 'high';
}

export type Log = (event: LogEvent) => void;

const SAMPLE_RATE = 0.1;

export const consoleLog: Log = ({ route, status, code, severity = 'info' }) => {
  if (severity !== 'info' || status >= 500 || Math.random() < SAMPLE_RATE) {
    console.log(JSON.stringify({ route, status, code, severity }));
  }
};

export const logUnexpected = (log: Log, route: string, error: unknown) =>
  log({
    route,
    status: 500,
    code: error instanceof Error ? error.name : 'unknown',
    severity: 'high',
  });
