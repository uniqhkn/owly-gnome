# Owly GNOME 0.3.0

Incoming requests can now be answered from the notification.

## Changes

- An incoming request shows a notification with **Accept** and **Decline**. It uses critical urgency, so the buttons show without hovering and the notification also appears in Do Not Disturb. It closes when the request is answered, withdrawn or times out.
- Incoming requests no longer open the Quick Settings menu by themselves. Accept and Decline are still in the menu.
- Answers are written to the receiver asynchronously and one at a time, instead of with a blocking write on the Shell's main loop.
- GNOME Shell 45 is no longer supported because its notification API is different. GNOME 46–51 remain targets.

## Upgrading from 0.2.0

The UUID is unchanged, so 0.3.0 updates the installed extension in place:

1. Turn sharing off and run `./scripts/install.sh`.
2. Log out and back in.

No `enable` step is needed. If the tile does not appear, check `gsettings get org.gnome.shell disable-user-extensions` as described in the README.

The backend is unchanged: still upstream Owly commit `b611c30` ([t4t5/owly#128](https://github.com/t4t5/owly/pull/128)). Owly release 0.5.0 and older do not have `--json`.

## Tested

- GNOME 51.2 with an iPhone: the notification appears, and Accept from the notification works.
- Automated tests cover the notification flow, including closing on timeout.
- Not verified: GNOME 46–50 (checked against their source only), and whether the buttons show on the lock screen.

## Assets

- `owly-quick-settings@uniqhkn.github.io.shell-extension.zip`: frontend only.
- `owly-gnome-0.3.0-source.tar.gz`: source, scripts, docs and tests.

The ZIP is not a complete AirDrop stack: install the Owly backend described in docs/BACKEND.md first. This is not an approved GNOME Extensions listing or an official Owly release. Owly attribution and MIT notices are included.
