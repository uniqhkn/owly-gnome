# Owly GNOME 0.3.1

Sharing now keeps running while the screen is locked.

## Fixes

- Locking the screen no longer stops sharing. GNOME turns off extensions on lock unless they ask to stay on, so 0.3.0 and earlier stopped the receiver and radio when the screen locked: requests sent to a locked computer never arrived, and sharing was off after unlocking. The extension now stays on in the lock screen.
- While locked, the Owly tile is hidden and requests cannot be answered. The lock screen shows that Owly has a request, without its buttons. After unlocking, the notification with **Accept** and **Decline** appears, as long as the sender is still waiting.

## Upgrading from 0.3.0

The UUID is unchanged, so 0.3.1 updates the installed extension in place:

1. Turn sharing off and run `./scripts/install.sh`.
2. Log out and back in.

The backend is unchanged: still upstream Owly commit `b611c30` ([t4t5/owly#128](https://github.com/t4t5/owly/pull/128)).

## Tested

- Automated tests cover hiding the tile while locked, refusing answers while locked and answering after unlock.
- The lock-screen behavior follows GNOME Shell 51.2's source: the lock screen session has no notification banners, and its notification list shows no buttons.
- GNOME 51.2 with an iPhone: with the screen locked, a request shows "Owly" on the lock screen; after unlocking within the time limit, the notification with Accept and Decline appears and Accept works; sharing is still on after unlocking.

## Assets

- `owly-quick-settings@uniqhkn.github.io.shell-extension.zip`: frontend only.
- `owly-gnome-0.3.1-source.tar.gz`: source, scripts, docs and tests.

The ZIP is not a complete AirDrop stack: install the Owly backend described in docs/BACKEND.md first. This is not an approved GNOME Extensions listing or an official Owly release. Owly attribution and MIT notices are included.
