import * as core from '@actions/core';
import * as exec from '@actions/exec';
import path from 'path';
import { installGh, verifyInstalledGh } from './installer';

export async function run(): Promise<void> {
  try {
    const versionSpec = core.getInput('gh-version') || 'latest';
    const token = core.getInput('token');
    const architecture = core.getInput('architecture');

    const installation = await installGh(versionSpec, token, architecture);

    await verifyInstalledGh(installation.binPath);

    core.addPath(installation.binPath);
    core.setOutput('gh-version', installation.version);
    core.info(`Successfully set up GitHub CLI ${installation.version}`);

    const executablePath = path.join(
      installation.binPath,
      process.platform === 'win32' ? 'gh.exe' : 'gh'
    );
    const versionOutput = await exec.getExecOutput(
      executablePath,
      ['--version'],
      {
        silent: true
      }
    );

    core.info(versionOutput.stdout.trim().split('\n')[0]);
  } catch (error) {
    core.setFailed((error as Error).message);
  }
}
