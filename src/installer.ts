import * as core from '@actions/core';
import * as httpm from '@actions/http-client';
import * as tc from '@actions/tool-cache';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import semver from 'semver';
import {
  Architecture,
  ArchiveExtension,
  GhRelease,
  GhReleaseAsset,
  InstalledGh,
  ReleasePlatform,
  ResolvedRelease
} from './types';
import {
  getArchitecture,
  getPlatform,
  toReleaseArchitecture,
  toToolCacheArchitecture
} from './system';

const API_ROOT = 'https://api.github.com/repos/cli/cli/releases';
const TOOL_NAME = 'gh';

export async function installGh(
  versionSpec: string,
  token: string,
  architectureInput?: string
): Promise<InstalledGh> {
  const platform = getPlatform();
  const runnerArchitecture = getArchitecture(architectureInput);
  const release = await resolveRelease(
    versionSpec,
    token,
    platform,
    runnerArchitecture
  );
  const toolCacheArchitecture = toToolCacheArchitecture(runnerArchitecture);
  const cachedTool = tc.find(TOOL_NAME, release.version, toolCacheArchitecture);

  if (cachedTool) {
    return {
      version: release.version,
      toolPath: cachedTool,
      binPath: path.join(cachedTool, 'bin')
    };
  }

  const archivePath = await tc.downloadTool(release.archiveDownloadUrl);
  const checksumFilePath = await tc.downloadTool(release.checksumDownloadUrl);

  await verifyChecksum(archivePath, checksumFilePath, release.archiveName);

  const extractedPath =
    release.archiveExtension === '.zip'
      ? await tc.extractZip(archivePath)
      : await tc.extractTar(archivePath);

  const installRoot = await findInstallRoot(
    extractedPath,
    stripArchiveExtension(release.archiveName)
  );

  const cachedPath = await tc.cacheDir(
    installRoot,
    TOOL_NAME,
    release.version,
    toolCacheArchitecture
  );

  return {
    version: release.version,
    toolPath: cachedPath,
    binPath: path.join(cachedPath, 'bin')
  };
}

export async function resolveRelease(
  versionSpec: string,
  token: string,
  platform: ReleasePlatform,
  architecture: Architecture
): Promise<ResolvedRelease> {
  const normalizedVersion = normalizeVersionSpec(versionSpec);
  const release =
    normalizedVersion === 'latest'
      ? await fetchRelease(`${API_ROOT}/latest`, token)
      : await fetchRelease(
          `${API_ROOT}/tags/v${normalizedVersion}`,
          token,
          normalizedVersion
        );

  validateRelease(release);

  const version = normalizeTagName(release.tag_name);
  const archiveExtension = getArchiveExtension(platform);
  const assetArchitecture = toReleaseArchitecture(architecture);
  const archiveName = buildArchiveName(
    version,
    platform,
    assetArchitecture,
    archiveExtension
  );
  const checksumFileName = `gh_${version}_checksums.txt`;
  const archiveAsset = findAsset(release.assets, archiveName);
  const checksumAsset = findAsset(release.assets, checksumFileName);

  return {
    version,
    platform,
    runnerArchitecture: architecture,
    assetArchitecture,
    archiveExtension,
    archiveName,
    archiveDownloadUrl: archiveAsset.browser_download_url,
    checksumFileName,
    checksumDownloadUrl: checksumAsset.browser_download_url
  };
}

export function normalizeVersionSpec(versionSpec: string): string {
  const normalized = versionSpec.trim();

  if (!normalized || normalized === 'latest') {
    return 'latest';
  }

  const cleaned = normalized.startsWith('v') ? normalized.slice(1) : normalized;

  if (!semver.valid(cleaned)) {
    throw new Error(
      `Invalid gh-version "${versionSpec}". Use "latest" or an exact version such as "2.91.0".`
    );
  }

  return cleaned;
}

export function normalizeTagName(tagName: string): string {
  return tagName.startsWith('v') ? tagName.slice(1) : tagName;
}

export function getArchiveExtension(
  platform: ReleasePlatform
): ArchiveExtension {
  switch (platform) {
    case 'linux':
      return '.tar.gz';
    case 'macOS':
    case 'windows':
      return '.zip';
  }
}

export function buildArchiveName(
  version: string,
  platform: ReleasePlatform,
  assetArchitecture: string,
  extension: ArchiveExtension
): string {
  return `gh_${version}_${platform}_${assetArchitecture}${extension}`;
}

export function stripArchiveExtension(fileName: string): string {
  return fileName.replace(/(\.tar\.gz|\.zip)$/u, '');
}

export function parseChecksums(contents: string): Map<string, string> {
  const checksums = new Map<string, string>();

  for (const line of contents.split('\n')) {
    const trimmed = line.trim();

    if (!trimmed) {
      continue;
    }

    const match = /^([a-f0-9]{64})\s+(\S+)$/iu.exec(trimmed);

    if (!match) {
      continue;
    }

    checksums.set(match[2], match[1].toLowerCase());
  }

  return checksums;
}

export async function verifyChecksum(
  archivePath: string,
  checksumFilePath: string,
  archiveName: string
): Promise<void> {
  const checksumContents = await fs.promises.readFile(checksumFilePath, 'utf8');
  const checksums = parseChecksums(checksumContents);
  const expectedChecksum = checksums.get(archiveName);

  if (!expectedChecksum) {
    throw new Error(
      `Checksum for ${archiveName} was not found in ${path.basename(checksumFilePath)}.`
    );
  }

  const actualChecksum = await sha256File(archivePath);

  if (actualChecksum !== expectedChecksum) {
    throw new Error(
      `Checksum verification failed for ${archiveName}. Expected ${expectedChecksum} but found ${actualChecksum}.`
    );
  }
}

async function fetchRelease(
  url: string,
  token: string,
  requestedVersion?: string
): Promise<GhRelease> {
  const client = new httpm.HttpClient('setup-gh');
  const headers: Record<string, string> = {
    accept: 'application/vnd.github+json',
    'user-agent': 'setup-gh'
  };

  if (token) {
    headers.authorization = `token ${token}`;
  }

  const response = await client.get(url, headers);
  const statusCode = response.message.statusCode ?? 500;
  const responseBody = await response.readBody();

  if (statusCode >= 400) {
    if (statusCode === 404 && requestedVersion) {
      throw new Error(
        `GitHub CLI version ${requestedVersion} was not found in cli/cli releases.`
      );
    }

    throw new Error(
      `Failed to fetch GitHub CLI release metadata (${statusCode}): ${responseBody}`
    );
  }

  return JSON.parse(responseBody) as GhRelease;
}

function validateRelease(release: GhRelease): void {
  if (release.draft) {
    throw new Error(
      `Release ${release.tag_name} is a draft and cannot be installed.`
    );
  }
}

function findAsset(
  assets: GhReleaseAsset[],
  assetName: string
): GhReleaseAsset {
  const asset = assets.find((candidate) => candidate.name === assetName);

  if (!asset) {
    throw new Error(
      `Unable to find release asset ${assetName} in cli/cli release metadata.`
    );
  }

  return asset;
}

async function findInstallRoot(
  extractedPath: string,
  expectedDirectoryName: string
): Promise<string> {
  const expectedPath = path.join(extractedPath, expectedDirectoryName);

  if (await isDirectory(expectedPath)) {
    return expectedPath;
  }

  const entries = await fs.promises.readdir(extractedPath, {
    withFileTypes: true
  });
  const directories = entries.filter((entry) => entry.isDirectory());

  if (directories.length === 1) {
    return path.join(extractedPath, directories[0].name);
  }

  throw new Error(
    `Unable to determine extracted install directory for ${expectedDirectoryName}.`
  );
}

async function isDirectory(directoryPath: string): Promise<boolean> {
  try {
    const stats = await fs.promises.stat(directoryPath);
    return stats.isDirectory();
  } catch {
    return false;
  }
}

async function sha256File(filePath: string): Promise<string> {
  return await new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);

    stream.on('error', reject);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

export async function verifyInstalledGh(binPath: string): Promise<void> {
  const executableName = process.platform === 'win32' ? 'gh.exe' : 'gh';
  const executablePath = path.join(binPath, executableName);

  if (
    !(await isDirectory(path.dirname(executablePath))) ||
    !fs.existsSync(executablePath)
  ) {
    throw new Error(
      `GitHub CLI executable was not found at ${executablePath}.`
    );
  }

  core.debug(`Verified GitHub CLI executable at ${executablePath}`);
}
