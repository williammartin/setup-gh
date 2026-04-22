export type Architecture = 'x64' | 'x86' | 'arm64' | 'arm';
export type ReleasePlatform = 'linux' | 'macOS' | 'windows';
export type ArchiveExtension = '.tar.gz' | '.zip';

export interface GhReleaseAsset {
  name: string;
  browser_download_url: string;
}

export interface GhRelease {
  tag_name: string;
  draft: boolean;
  prerelease: boolean;
  assets: GhReleaseAsset[];
}

export interface ResolvedRelease {
  version: string;
  platform: ReleasePlatform;
  runnerArchitecture: Architecture;
  assetArchitecture: string;
  archiveExtension: ArchiveExtension;
  archiveName: string;
  archiveDownloadUrl: string;
  checksumFileName: string;
  checksumDownloadUrl: string;
}

export interface InstalledGh {
  version: string;
  toolPath: string;
  binPath: string;
}
