import os from 'os';
import { Architecture, ReleasePlatform } from './types';

const ARCHITECTURE_ALIASES: Record<string, Architecture> = {
  x64: 'x64',
  amd64: 'x64',
  x86: 'x86',
  '386': 'x86',
  ia32: 'x86',
  arm64: 'arm64',
  arm: 'arm'
};

export function getPlatform(): ReleasePlatform {
  switch (process.platform) {
    case 'linux':
      return 'linux';
    case 'darwin':
      return 'macOS';
    case 'win32':
      return 'windows';
    default:
      throw new Error(
        `setup-gh does not support platform ${process.platform}.`
      );
  }
}

export function getArchitecture(input?: string): Architecture {
  const candidate = (input || os.arch()).trim();
  const normalized = ARCHITECTURE_ALIASES[candidate];

  if (!normalized) {
    throw new Error(
      `Unsupported architecture "${candidate}". Supported values are x64, x86, arm64, and arm.`
    );
  }

  return normalized;
}

export function toReleaseArchitecture(architecture: Architecture): string {
  switch (architecture) {
    case 'x64':
      return 'amd64';
    case 'x86':
      return '386';
    case 'arm64':
      return 'arm64';
    case 'arm':
      return 'armv6';
  }
}

export function toToolCacheArchitecture(architecture: Architecture): string {
  return architecture;
}
