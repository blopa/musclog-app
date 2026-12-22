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
    child.stdout = new EventEmitter();
    spawn.mockReturnValue(child);
    exit = jest.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
  });

  afterEach(() => jest.restoreAllMocks());

  it('propagates a late failure even after the export message', () => {
    require('../export-web-wrapper');
    child.stdout.emit('data', Buffer.from('Exported: dist'));
    child.emit('close', 7, null);
    expect(exit).toHaveBeenCalledWith(7);
  });

  it('fails when the child is terminated by a signal', () => {
    require('../export-web-wrapper');
    child.emit('close', null, 'SIGTERM');
    expect(exit).toHaveBeenCalledWith(1);
  });

  it('runs Expo directly and reports spawn errors', () => {
    require('../export-web-wrapper');
    expect(spawn).toHaveBeenCalledWith(
      process.execPath,
      expect.arrayContaining(['export', '--platform', 'web']),
      expect.objectContaining({ stdio: 'inherit' })
    );
    child.emit('error', new Error('spawn failed'));
    expect(exit).toHaveBeenCalledWith(1);
  });
});
