const { EventEmitter } = require('events');

jest.mock('child_process', () => ({ spawn: jest.fn() }));

let spawn: jest.Mock;

describe('web export wrapper', () => {
  let child: any;
  let exit: jest.SpyInstance;

  beforeEach(() => {
    jest.resetModules();
    spawn = require('child_process').spawn;
    child = new EventEmitter();
    spawn.mockReturnValue(child);
    exit = jest.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
  });

  afterEach(() => jest.restoreAllMocks());

  it.each([0, 7])('exits with the code Expo exits with (%i)', (code) => {
    require('../export-web-wrapper');
    child.emit('close', code, null);
    expect(exit).toHaveBeenCalledWith(code);
  });

  it('fails when the child is terminated by a signal', () => {
    require('../export-web-wrapper');
    child.emit('close', null, 'SIGTERM');
    expect(exit).toHaveBeenCalledWith(1);
  });

  it('runs Expo directly in production mode with inherited output', () => {
    require('../export-web-wrapper');
    expect(spawn).toHaveBeenCalledWith(
      process.execPath,
      expect.arrayContaining(['export', '--platform', 'web']),
      expect.objectContaining({
        stdio: 'inherit',
        env: expect.objectContaining({ NODE_ENV: 'production' }),
      })
    );
  });

  it('reports spawn errors as a failure', () => {
    require('../export-web-wrapper');
    child.emit('error', new Error('spawn failed'));
    expect(exit).toHaveBeenCalledWith(1);
  });
});
