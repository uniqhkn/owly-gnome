<p align="center"><img src="docs/logo/owly.svg" width="128" height="128" alt="Owly GNOME logo"></p>

# Owly GNOME

An unofficial GNOME Quick Settings frontend for [Owly](https://github.com/t4t5/owly), maintained in [uniqhkn/owly-gnome](https://github.com/uniqhkn/owly-gnome).

Send files to an iPhone or iPad, discover nearby AirDrop receivers, and approve incoming transfers from the system menu. Owly provides the radio and AirDrop implementation; this project provides the GNOME interface.

The Owly JSON interface this frontend uses was merged upstream in [t4t5/owly#128](https://github.com/t4t5/owly/pull/128) but is not in an Owly release yet. Until one includes it, setup builds Owly from the merge commit.

**Will it work on my Wi-Fi card?** It depends on the card, not on GNOME. Check Owly's [supported hardware](https://github.com/t4t5/owly#supported-hardware) table, and run `owly doctor` once Owly is installed. This frontend is used daily with an Intel AX201 (`8086:06f0`), which is not in that table yet.

<p align="center"><img src="docs/demo.gif" width="800" alt="Owly in GNOME Quick Settings: turning sharing on, finding an iPhone, sending a photo, and accepting an incoming one from the notification"></p>

## Features

- An Owly tile in Quick Settings, available even when sharing is off.
- Nearby device discovery with refresh that keeps the menu open.
- A GTK file chooser for sending one or multiple files.
- Accept or decline incoming transfers from the notification or the menu.
- Received files in Downloads and an action to open that folder.
- English labels, bordered device rows, and distinct action colors.

## Requirements

- GNOME Shell 46–51 are API targets. User testing has been on GNOME 51.1 and 51.2; other versions are not verified.
- GJS, GTK 4.10 or newer, and `gnome-extensions`.
- Supported Owly hardware, daemon, polkit and network configuration.
- **An Owly CLI with the JSON interface.** Owly 0.5.0 and older do not have it. See [backend setup](docs/BACKEND.md).

## Install

Clone this repository or extract a source release. On a new machine, install the [system prerequisites](docs/BACKEND.md#prerequisites), then run from the repository root:

```sh
./scripts/setup.sh --check
./scripts/setup.sh
```

Setup checks the desktop, fetches the pinned Owly source, runs CLI tests, builds Owly, installs it with sudo, restarts its service and installs the extension. Run setup as your normal desktop user, not through sudo; only its backend installation step requests elevated access. This replaces Owly's system CLI/service files. Stop any existing sharing session first.

If a backend with the JSON interface is already installed and only the extension needs updating:

```sh
./scripts/install.sh --check
./scripts/install.sh
```

Neither path installs distribution packages or changes firewall rules. You need a GNOME session on a Linux system using systemd and NetworkManager for automatic backend installation. For source-only builds, offline/local source options, SELinux paths and manual installation, see [backend setup](docs/BACKEND.md).

Log out and back in. If GNOME did not recognize the extension during installation:

```sh
gnome-extensions enable owly-quick-settings@uniqhkn.github.io
```

GNOME remembers the enabled extension across logins. Sharing itself starts off when the extension loads.

**Upgrading from 0.1.0:** the UUID changed from `owly-quick-settings@owly.local` to `owly-quick-settings@uniqhkn.github.io`, so 0.2.0 installs as a new extension instead of updating in place. The installer disables the old one. A running GNOME session does not see a new UUID, so after logging back in, enable the extension once with `gnome-extensions enable owly-quick-settings@uniqhkn.github.io`, then remove the old one with `gnome-extensions uninstall owly-quick-settings@owly.local`.

If the tile still does not appear, run `gsettings get org.gnome.shell disable-user-extensions`. GNOME sets it to `true` after a Shell crash, which turns off every user extension, even ones listed as enabled. Set it back with `gsettings set org.gnome.shell disable-user-extensions false`.

To install a release ZIP after setting up the backend:

```sh
gnome-extensions install --force owly-quick-settings@uniqhkn.github.io.shell-extension.zip
```

Then log out and back in and enable the extension as above if necessary.

## Use

1. Open Quick Settings and click **Owly** to turn sharing on.
2. Set the iPhone or iPad AirDrop setting to **Everyone for 10 Minutes** and keep it awake.
3. Open the tile's arrow and choose **Refresh nearby devices**. Discovery takes up to 15 seconds.
4. Select a device, choose files, and accept on the receiving device.
5. For incoming files, choose **Accept** or **Decline** in the notification, or in the Owly menu, within 15 seconds.

Sharing stays on while the screen is locked. The lock screen shows that a request arrived but offers no buttons, and the tile is hidden there; unlock within the time limit to answer it.

Files go to your XDG Downloads directory, falling back to `~/Downloads`. Links are shown and never opened automatically. Owly cards using exclusive radio mode may disconnect Wi-Fi while sharing is on. Turn sharing off to release the radio.

Do not run another Owly receiver or radio lease at the same time. The installer disables the earlier `owly@owly.local` panel edition and the 0.1.0 `owly-quick-settings@owly.local` extension if enabled; it does not remove them.

## Uninstall

Turn sharing off, then:

```sh
./scripts/uninstall.sh
```

This removes only this user's Quick Settings extension. It leaves Owly, received files and the original panel edition installed. Log out and back in if the tile remains visible until Shell reloads.

## Troubleshooting

Run `owly doctor` for radio/hardware diagnostics. Check `journalctl --user -b -o cat` for Shell errors. Send failures include the CLI outcome when available.

The initial user reported successful transfers in both directions with iPhone and iPad. Intermittent outgoing/connectivity failures also occurred and later cleared; one cleared after reboot. Their cause is unverified, and no protocol fix is claimed. See [testing](docs/TESTING.md) for the limits of validation.

## Development and packaging

```sh
./scripts/check.sh
./scripts/pack.sh
```

Packaging writes the extension ZIP and a versioned source archive into `dist/`. These files are ignored by Git. The release version is in `VERSION`. `metadata.json` has no integer `version`: extensions.gnome.org assigns it.

See [changes](CHANGELOG.md), [CLI interface](docs/CLI.md), [contribution notes](CONTRIBUTING.md) and [release notes](docs/RELEASE-0.4.0.md).

## Attribution and status

Owly originates from [T4T5's Owly project](https://github.com/t4t5/owly). This frontend is an independent integration and is not an official Owly release. This repository is not an approved extensions.gnome.org listing.

The existing [MIT license](LICENSE) and upstream copyright notice are preserved, including in the extension ZIP. Further GNOME Extensions review work is deferred; a packaged release is not a claim of review compliance.
