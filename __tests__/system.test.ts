import {
  getArchitecture,
  getPlatform,
  toReleaseArchitecture,
  toToolCacheArchitecture
} from '../src/system';

describe('system helpers', () => {
  it('maps architecture aliases', () => {
    expect(getArchitecture('amd64')).toBe('x64');
    expect(getArchitecture('386')).toBe('x86');
  });

  it('maps release architectures', () => {
    expect(toReleaseArchitecture('x64')).toBe('amd64');
    expect(toReleaseArchitecture('x86')).toBe('386');
    expect(toReleaseArchitecture('arm64')).toBe('arm64');
    expect(toReleaseArchitecture('arm')).toBe('armv6');
  });

  it('preserves tool cache architectures', () => {
    expect(toToolCacheArchitecture('x64')).toBe('x64');
  });

  it('returns a supported platform for the current runner', () => {
    expect(['linux', 'macOS', 'windows']).toContain(getPlatform());
  });
});
