# Owly GNOME 0.2.0

The Owly JSON interface this frontend needs is now part of upstream Owly ([t4t5/owly#128](https://github.com/t4t5/owly/pull/128)). The backend no longer needs a patch: setup builds upstream commit `b611c30`.

## Upgrading from 0.1.0

The extension UUID changed from `owly-quick-settings@owly.local` to `owly-quick-settings@uniqhkn.github.io`, so 0.2.0 installs as a new extension rather than updating the old one in place.

1. Turn sharing off and run `./scripts/install.sh`. It disables the old extension.
2. Log out and back in. A running GNOME session does not see a new UUID, so the installer cannot enable it yet.
3. Enable it once: `gnome-extensions enable owly-quick-settings@uniqhkn.github.io`.
4. Remove the old extension: `gnome-extensions uninstall owly-quick-settings@owly.local`.

If the tile still does not appear, run `gsettings get org.gnome.shell disable-user-extensions`. GNOME sets it to `true` after a Shell crash, which turns off every user extension, even ones listed as enabled. Set it back with `gsettings set org.gnome.shell disable-user-extensions false`.

Owly release 0.5.0 and older do not have `--json`. If a distribution package update installs one of them over this backend, the extension stops with `unexpected argument '--json'`. Rerun setup, or install an Owly release that includes #128 once one exists.

## New-machine setup

```sh
./scripts/setup.sh --check
./scripts/setup.sh
```

Setup fetches the pinned Owly commit, runs its CLI tests, builds release binaries and then requests sudo for backend installation. It installs the frontend afterward. Distribution packages and firewall rules are not changed automatically.

## Tested

- The backend script from a fresh GitHub clone: all 20 CLI tests passed and the release build completed. Its `--install-system` step was not run.
- Sending and receiving between GNOME 51.2 and an iPhone, with an Arch package built from the same upstream commit.
- Other GNOME versions and a full setup on a clean machine are not verified.

## Assets

- `owly-quick-settings@uniqhkn.github.io.shell-extension.zip`: frontend only.
- `owly-gnome-0.2.0-source.tar.gz`: source, scripts, docs and tests.

The ZIP is not a complete AirDrop stack: install the Owly backend described in docs/BACKEND.md first. This is not an approved GNOME Extensions listing or an official Owly release. Owly attribution and MIT notices are included.
