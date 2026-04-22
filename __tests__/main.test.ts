jest.mock('@actions/core');
jest.mock('@actions/exec');
jest.mock('../src/installer');

import * as core from '@actions/core';
import * as exec from '@actions/exec';
import { installGh, verifyInstalledGh } from '../src/installer';
import { run } from '../src/main';

const mockedCore = core as jest.Mocked<typeof core>;
const mockedExec = exec as jest.Mocked<typeof exec>;
const mockedInstallGh = installGh as jest.MockedFunction<typeof installGh>;
const mockedVerifyInstalledGh = verifyInstalledGh as jest.MockedFunction<
  typeof verifyInstalledGh
>;

describe('run', () => {
  beforeEach(() => {
    mockedCore.getInput.mockImplementation((name: string) => {
      switch (name) {
        case 'gh-version':
          return '2.91.0';
        case 'token':
          return '';
        case 'architecture':
          return '';
        default:
          return '';
      }
    });

    mockedInstallGh.mockResolvedValue({
      version: '2.91.0',
      toolPath: '/toolcache/gh/2.91.0/x64',
      binPath: '/toolcache/gh/2.91.0/x64/bin'
    });
    mockedVerifyInstalledGh.mockResolvedValue();
    mockedExec.getExecOutput.mockResolvedValue({
      exitCode: 0,
      stdout: 'gh version 2.91.0\n',
      stderr: ''
    });
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('installs gh and sets outputs', async () => {
    await run();

    expect(mockedInstallGh).toHaveBeenCalledWith('2.91.0', '', '');
    expect(mockedCore.addPath).toHaveBeenCalledWith(
      '/toolcache/gh/2.91.0/x64/bin'
    );
    expect(mockedCore.setOutput).toHaveBeenCalledWith('gh-version', '2.91.0');
    expect(mockedExec.getExecOutput).toHaveBeenCalled();
  });

  it('marks the action failed on installer error', async () => {
    mockedInstallGh.mockRejectedValue(new Error('boom'));

    await run();

    expect(mockedCore.setFailed).toHaveBeenCalledWith('boom');
  });
});
