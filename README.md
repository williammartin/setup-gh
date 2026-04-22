# setup-gh

Set up your GitHub Actions workflow with a specific version of the GitHub CLI.

This action installs `gh` from upstream [`cli/cli`](https://github.com/cli/cli) releases, verifies the downloaded archive against the published checksums, adds `gh` to the `PATH`, and exposes the resolved version as an output.

## Usage

```yaml
- uses: ./
  with:
    gh-version: '2.91.0'
```

```yaml
- uses: ./
  with:
    gh-version: latest
```

```yaml
- uses: ./
  with:
    gh-version: '2.91.0'
    architecture: x64
    token: ${{ github.token }}
```

## Inputs

| Name           | Description                                                                                                               | Default                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | --- | ------ |
| `gh-version`   | Exact `gh` version to install, or `latest`. Leading `v` is accepted.                                                      | `latest`                                                       |
| `architecture` | Target architecture. Supported values: `x64`, `x86`, `arm64`, `arm`, `amd64`, `386`. Defaults to the runner architecture. | runner architecture                                            |
| `token`        | GitHub token used for release API requests. Helpful for avoiding API rate limits.                                         | `${{ github.server_url == 'https://github.com' && github.token |     | '' }}` |

## Outputs

| Name         | Description                     |
| ------------ | ------------------------------- |
| `gh-version` | The resolved installed version. |

## Supported platforms

- Linux: `.tar.gz` release assets
- macOS: `.zip` release assets
- Windows: `.zip` release assets

## Notes

- The action intentionally supports only **exact versions** and **`latest`** in its first version.
- Downloads are verified against the upstream `gh_<version>_checksums.txt` file published with each `cli/cli` release.

## Testing

The repository includes a smoke-test workflow that runs the action itself on:

- `ubuntu-latest`
- `macos-latest`
- `windows-latest`

For each runner, it installs both an exact version and `latest`, then verifies:

- `gh` is on `PATH`
- `gh --version` succeeds
- exact-version installs match the requested version
- the action output `gh-version` is set correctly
