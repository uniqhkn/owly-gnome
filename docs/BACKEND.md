# Owly backend setup

The frontend calls the Owly CLI. The JSON interface it needs was merged upstream in [t4t5/owly#128](https://github.com/t4t5/owly/pull/128), so stock upstream source is built without a patch.

## Pinned commit

- Upstream: https://github.com/t4t5/owly
- Commit: `b611c3024924cf9fa20a048dfeaaafd3ce1e39c2`

Release 0.5.0 and older do not include `--json`. Installing one of them over this backend, for example through a distribution package update, makes the extension fail with `unexpected argument '--json'`. Any later release that includes #128 can replace this pinned build.

## Prerequisites

Automatic system installation targets a GNOME desktop using systemd and NetworkManager. It is not a NixOS installation mechanism.

Install these using your distribution's package manager before setup:

- Git, Rust/Cargo 1.88 or newer, a C compiler (`cc`) and the usual native build toolchain.
- GJS, GTK 4 introspection support, GNOME Shell and its `gnome-extensions` command.
- sudo, D-Bus, systemd, polkit, NetworkManager (`nmcli`), iproute2 (`ip`), iputils (`ping`) and util-linux (`mount`). These runtime requirements follow the pinned Owly packaging.
- BlueZ for Bluetooth wake-up advertisements; hostapd is needed for radio modes that use a hidden AP.

Package names and installation paths vary by distribution. The scripts report missing commands and do not run a package manager. Wi-Fi hardware support and firewall setup remain upstream Owly requirements. A successful preflight does not establish that the radio works.

## Guided setup

From the frontend repository root, without sudo:

```sh
./scripts/setup.sh --check
./scripts/setup.sh
```

The first command performs desktop/build prerequisite checks only. It does not download, compile, contact the daemon, request sudo or change settings. It does not prove network access or native/runtime completeness.

The second command clones the pinned backend into a versioned folder under `${XDG_CACHE_HOME:-$HOME/.cache}/owly-gnome/`, runs CLI tests and builds release binaries. Only after successful tests/build does it invoke the upstream system installer using sudo, reload/start/restart owlyd and reload NetworkManager configuration. Then it installs/enables the extension for the current user. Log out and back in afterward.

This overwrites Owly's existing system installation paths and restarts its daemon. Turn off sharing first. The installer is not transactional: a system-install failure is reported, but already installed system files are not automatically rolled back. Removing the frontend does not uninstall Owly.

A different fresh clone location can be selected:

```sh
./scripts/setup.sh --work-dir /path/to/new/owly-backend
```

For an existing checkout at the pinned commit:

```sh
./scripts/setup.sh --source /path/to/owly-backend
```

Only clean sources are accepted. Tracked changes, untracked files, and the wrong commit are rejected without resetting or cleaning the checkout. Repeating setup is supported.

To test/build without changing system files:

```sh
./scripts/backend.sh --source /path/to/owly-backend
```

Add `--install-system` to explicitly install that build. The script uses the checkout's `target/` directory, and `/usr/libexec` on detected SELinux systems. Offline builds require both an existing checkout and cached Cargo dependencies; use `CARGO_NET_OFFLINE=true` if required. Downloading from GitHub and crates.io on a new machine still requires working networking.

## Manual build


Install Rust 1.88 or newer and upstream Owly's distribution-specific dependencies first. From this frontend checkout:

```sh
git clone https://github.com/t4t5/owly.git ../owly-backend
git -C ../owly-backend checkout b611c3024924cf9fa20a048dfeaaafd3ce1e39c2
cd ../owly-backend
cargo build --release --locked -p owlyd -p owly-cli
sudo sh packaging/install.sh owly
sudo systemctl daemon-reload
sudo systemctl enable --now owlyd
sudo systemctl restart owlyd
sudo nmcli general reload conf
```

The pinned checkout is detached intentionally. Review upstream packaging for your distribution. On SELinux systems, review `LIBEXECDIR` before installation. The upstream install script documents its environment overrides.

Run `owly doctor`. Ensure the firewall permits the upstream receiver requirements (TCP 8771 on awdl0). Do not broadly disable your firewall.

Return to the frontend checkout and run `./scripts/install.sh --check` and `./scripts/install.sh`.

## Upstream contribution

The JSON interface was merged upstream on 2026-12-08 in [#128](https://github.com/t4t5/owly/pull/128); upstream documents it in `docs/cli-json.md`. This frontend remains an independent project.
