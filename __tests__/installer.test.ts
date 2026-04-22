import nock from 'nock';
import {
  buildArchiveName,
  getArchiveExtension,
  normalizeTagName,
  normalizeVersionSpec,
  parseChecksums,
  resolveRelease
} from '../src/installer';

describe('installer helpers', () => {
  afterEach(() => {
    nock.cleanAll();
  });

  it('normalizes latest', () => {
    expect(normalizeVersionSpec('latest')).toBe('latest');
  });

  it('normalizes a leading v in exact versions', () => {
    expect(normalizeVersionSpec('v2.91.0')).toBe('2.91.0');
  });

  it('rejects partial versions', () => {
    expect(() => normalizeVersionSpec('2.91')).toThrow(
      'Invalid gh-version "2.91"'
    );
  });

  it('builds archive names per platform', () => {
    expect(
      buildArchiveName('2.91.0', 'linux', 'amd64', getArchiveExtension('linux'))
    ).toBe('gh_2.91.0_linux_amd64.tar.gz');
    expect(
      buildArchiveName('2.91.0', 'macOS', 'arm64', getArchiveExtension('macOS'))
    ).toBe('gh_2.91.0_macOS_arm64.zip');
    expect(
      buildArchiveName(
        '2.91.0',
        'windows',
        'amd64',
        getArchiveExtension('windows')
      )
    ).toBe('gh_2.91.0_windows_amd64.zip');
  });

  it('parses checksum files', () => {
    const checksums = parseChecksums(
      [
        'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa  gh_2.91.0_linux_amd64.tar.gz',
        'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb  gh_2.91.0_windows_amd64.zip'
      ].join('\n')
    );

    expect(checksums.get('gh_2.91.0_linux_amd64.tar.gz')).toBe(
      'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
    );
    expect(checksums.get('gh_2.91.0_windows_amd64.zip')).toBe(
      'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'
    );
  });

  it('normalizes release tags', () => {
    expect(normalizeTagName('v2.91.0')).toBe('2.91.0');
  });

  it('resolves the latest release asset for windows', async () => {
    nock('https://api.github.com')
      .get('/repos/cli/cli/releases/latest')
      .reply(200, {
        tag_name: 'v2.91.0',
        draft: false,
        prerelease: false,
        assets: [
          {
            name: 'gh_2.91.0_windows_amd64.zip',
            browser_download_url:
              'https://github.com/cli/cli/releases/download/v2.91.0/gh_2.91.0_windows_amd64.zip'
          },
          {
            name: 'gh_2.91.0_checksums.txt',
            browser_download_url:
              'https://github.com/cli/cli/releases/download/v2.91.0/gh_2.91.0_checksums.txt'
          }
        ]
      });

    const resolved = await resolveRelease('latest', '', 'windows', 'x64');

    expect(resolved.version).toBe('2.91.0');
    expect(resolved.archiveName).toBe('gh_2.91.0_windows_amd64.zip');
  });

  it('resolves an exact tag release for linux', async () => {
    nock('https://api.github.com')
      .get('/repos/cli/cli/releases/tags/v2.91.0')
      .reply(200, {
        tag_name: 'v2.91.0',
        draft: false,
        prerelease: false,
        assets: [
          {
            name: 'gh_2.91.0_linux_amd64.tar.gz',
            browser_download_url:
              'https://github.com/cli/cli/releases/download/v2.91.0/gh_2.91.0_linux_amd64.tar.gz'
          },
          {
            name: 'gh_2.91.0_checksums.txt',
            browser_download_url:
              'https://github.com/cli/cli/releases/download/v2.91.0/gh_2.91.0_checksums.txt'
          }
        ]
      });

    const resolved = await resolveRelease('2.91.0', '', 'linux', 'x64');

    expect(resolved.archiveName).toBe('gh_2.91.0_linux_amd64.tar.gz');
    expect(resolved.checksumFileName).toBe('gh_2.91.0_checksums.txt');
  });
});
