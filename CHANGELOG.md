# Changelog

## 0.4.0

- Added a logo (`docs/logo/`): the colour logo, a 16 px symbolic icon and a GitHub social preview image.
- Replaced the README demo with a new recording: the Owly icon, sending a photo, and accepting an incoming one from the notification.
- The README points to Owly's supported-hardware table and `owly doctor` near the top.
- Prepared the extension for extensions.gnome.org review: removed the deprecated integer `version` from `metadata.json` (the site assigns it), added `url`, and described the Owly backend requirement in the description.
- Explained in `disable()` why the extension runs on the lock screen.
- **Open Downloads** starts the file manager asynchronously.
- Marked `chooser.js` as a standalone GJS script.
- The file chooser uses `Gtk.FileDialog` instead of the deprecated `Gtk.FileChooserNative`, with the application ID `io.github.uniqhkn.OwlyFileChooser`. This needs GTK 4.10 or newer.
- "Files received", "Files sent" and "Could not send" notices come from the same Owly notification source as incoming requests. "Files sent" names the device.
- A device reported twice during one search is listed once.
- Send failures are shown as plain sentences: a declined transfer, and a device that did not answer (with a hint to unlock it and turn AirDrop on). Other errors lose the `owly:` prefix. The original reason is written to the log.
- The Quick Settings tile, its menu header and Owly notifications use the Owly symbolic icon instead of the generic folder icon.
- Removed an unused field and made Refresh follow the receiver state after a failed search start.

## 0.3.1

- Sharing no longer stops when the screen locks. GNOME used to turn the extension off on lock, which stopped the receiver and radio and left sharing off after unlocking.
- While locked, the tile is hidden and requests cannot be answered. The lock screen shows that Owly has a request; Accept and Decline appear after unlocking.

## 0.3.0

- Incoming requests show a notification with **Accept** and **Decline**. It uses critical urgency, so the buttons show without hovering and it also appears in Do Not Disturb; it closes when the request is answered, withdrawn or times out.
- Incoming requests no longer open the Quick Settings menu by themselves. Accept and Decline remain in the menu.
- Answers are written to the receiver asynchronously and one at a time, instead of with a blocking write on the Shell's main loop.
- Dropped GNOME Shell 45, whose notification API differs; 46–51 remain targets.

## 0.2.0

- Pinned the backend to the upstream merge of the JSON interface (t4t5/owly#128) and removed the local patch.
- Explained in the installer that Owly 0.5.0 and older lack `--json`.
- Changed the extension UUID to `owly-quick-settings@uniqhkn.github.io`. The installer disables the old `owly-quick-settings@owly.local` extension without removing it.
- Read the release version from one `VERSION` file in packaging and draft updates.
- Added a demo GIF to the README.

## 0.1.0

- Added a new-machine `setup.sh` entry point for desktop checks, pinned backend setup and frontend installation.
- Added a backend builder with explicit system installation, Rust/C compiler checks, local-source support and reruns.
- Reject incompatible or modified source checkouts without resetting user work.
- Run CLI tests and build release binaries before any privileged installation step.
- Added disposable Git-fixture tests for fresh clone flow, reruns, dirty sources, version errors, failures before sudo and setup orchestration.
- Documented system dependencies, service changes and remaining fresh-machine validation limits.

### Frontend and packaging

- Extracted the working Quick Settings frontend into its own repository.
- Preserved the original development UUID and integer extension version 4 for update compatibility.
- Added an Owly on/off tile, nearby discovery, inline refresh, GTK file selection, sending and incoming approval/decline.
- Added Downloads integration, notifications and English interface text.
- Added distinct device/action styling, hover/focus states and approval colors.
- Preserved send errors and guarded child-process cleanup and output ordering.
- Added user install/uninstall, checks and packaging scripts with automated checks.
- Added English usage, dependency, contribution and release documentation with upstream attribution.

The earlier panel-menu prototype remains in the original development workspace and is not included as a second extension in this release. The source extraction does not modify the installed working extension.
