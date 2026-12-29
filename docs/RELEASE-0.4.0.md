# Owly GNOME 0.4.0

Owly has its own icon, clearer notifications and a newer file chooser.

## Changes

- The Quick Settings tile, its menu header and Owly notifications use an Owly symbolic icon instead of the generic folder icon. It follows the Shell theme.
- "Files received", "Files sent" and "Could not send" are grouped under Owly with incoming requests. "Files sent" names the device.
- Send failures are shown as plain sentences when the other device declined the files or did not answer. Other errors are shown without the `owly:` prefix. The original reason is written to the log.
- The file chooser uses `Gtk.FileDialog` instead of the deprecated `Gtk.FileChooserNative`. This needs GTK 4.10 or newer.
- **Open Downloads** starts the file manager asynchronously.

## Fixes

- A device reported twice during one search is listed once.
- If a search cannot be started, Refresh is available again only while the receiver is ready.

## Project

- Changes for extensions.gnome.org review: `metadata.json` has a project `url`, a description that states the backend requirement, and no integer `version`, which the site assigns.
- Added a logo and a new demo recording. The README now points to Owly's supported-hardware table.

## Upgrading from 0.3.1

The UUID is unchanged, so 0.4.0 updates the installed extension in place:

1. Turn sharing off and run `./scripts/install.sh`.
2. Log out and back in.

No `enable` step is needed. If the tile does not appear, check `gsettings get org.gnome.shell disable-user-extensions` as described in the README.

The backend is unchanged: still upstream Owly commit `b611c30` ([t4t5/owly#128](https://github.com/t4t5/owly/pull/128)). Owly release 0.5.0 and older do not have `--json`.

## Tested

- GNOME 51.2 with an iPhone: the new icon shows and follows the theme, sending and cancelling work with the new file chooser, "Files sent" and "Files received" are grouped under Owly, and Open Downloads opens the file manager.
- Automated tests cover the shared notification source and the text of send failures.
- Not verified: the new send failure messages on a device, and GNOME 46–50.

## Assets

- `owly-quick-settings@uniqhkn.github.io.shell-extension.zip`: frontend only.
- `owly-gnome-0.4.0-source.tar.gz`: source, scripts, docs and tests.

The ZIP is not a complete AirDrop stack: install the Owly backend described in docs/BACKEND.md first. This is not an approved GNOME Extensions listing or an official Owly release. Owly attribution and MIT notices are included.
