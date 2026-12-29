import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import GLib from 'gi://GLib';
import St from 'gi://St';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as QuickSettings from 'resource:///org/gnome/shell/ui/quickSettings.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as MessageTray from 'resource:///org/gnome/shell/ui/messageTray.js';

// Normal menu items emit activate, which closes their parent menu.
// Refresh is an inline action: handle activation without emitting that signal.
const RefreshMenuItem = GObject.registerClass(
class RefreshMenuItem extends PopupMenu.PopupMenuItem {
    _init(callback) {
        super._init('Refresh nearby devices');
        this._callback = callback;
    }

    activate(_event) {
        this._callback();
    }
});

// Turns `owly send` outcomes and errors into text for the menu and
// notifications. The raw reason still goes to the log.
function sendFailure(name, reason) {
    if (reason === 'declined') return `${name} declined the files.`;
    if (/no AWDL peer answered|no such receiver found/.test(reason))
        return `${name} did not answer. Check that it is unlocked, awake and has AirDrop on, then try again.`;
    return reason.replace(/^owly: /, '');
}

export default class Owly extends Extension {
    enable() {
        this._alive = true;
        this._processes = new Set();
        this._requests = new Map();
        // A file named *-symbolic.svg is recoloured to match the Shell theme.
        this._icon = Gio.icon_new_for_string(`${this.path}/icons/owly-symbolic.svg`);
        this._indicator = new QuickSettings.SystemIndicator();
        this._button = new QuickSettings.QuickMenuToggle({
            title: 'Owly', subtitle: 'Off',
            gicon: this._icon, toggleMode: true,
        });
        // Keep the tile available even while sharing is off.
        this._button.visible = true;
        this._indicator.quickSettingsItems.push(this._button);
        this._button.connect('clicked', () => this._button.checked ? this._start() : this._stop());
        const menu = this._button.menu;
        menu.setHeader(this._icon, 'Owly', 'Share files with AirDrop');
        menu.actor.add_style_class_name('owly-menu');
        this._status = new PopupMenu.PopupMenuItem('Owly is off', {reactive: false});
        menu.addMenuItem(this._status);
        this._refresh = new RefreshMenuItem(() => this._browse());
        menu.addMenuItem(this._refresh);
        this._refresh.add_style_class_name('owly-refresh');
        menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem('Devices · select to send'));
        this._devices = new PopupMenu.PopupMenuSection();
        menu.addMenuItem(this._devices);
        menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem('Incoming requests'));
        this._incoming = new PopupMenu.PopupMenuSection();
        menu.addMenuItem(this._incoming);
        this._emptyIncoming = new PopupMenu.PopupMenuItem('No pending requests', {reactive: false});
        this._incoming.addMenuItem(this._emptyIncoming);
        this._emptyDevices();
        const downloads = menu.addAction('Open Downloads', () => {
            const uri = Gio.File.new_for_path(this._downloads()).get_uri();
            Gio.AppInfo.launch_default_for_uri_async(uri, null, null, (_source, result) => {
                try { Gio.AppInfo.launch_default_for_uri_finish(result); } catch (error) { this._say(error.message); }
            });
        });
        downloads.add_style_class_name('owly-action');
        this._status.add_style_class_name('owly-status');
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
        this._refresh.setSensitive(false);
        this._sessionId = Main.sessionMode.connect('updated', () => this._lockChanged());
        this._lockChanged();
    }

    // Shell keeps the extension enabled while locked (session-modes in
    // metadata.json) so the receiver stays up. The tile is hidden there and
    // answers wait for unlock: the lock screen shows no notification buttons,
    // and the queued banner with Accept/Decline appears after unlocking.
    _lockChanged() {
        const locked = Main.sessionMode.isLocked;
        if (locked) this._button.menu.close();
        this._button.visible = !locked;
    }

    _downloads() {
        return GLib.get_user_special_dir(GLib.UserDirectory.DIRECTORY_DOWNLOAD) ?? GLib.build_filenamev([GLib.get_home_dir(), 'Downloads']);
    }

    _say(text) {
        if (!this._alive) return;
        this._status.label.text = text;
        this._status.label.clutter_text.line_wrap = true;
        this._button.subtitle = this._requests.size ? 'Incoming request' :
            this._sending ? 'Sending…' : this._browsing ? 'Searching…' :
            this._ready ? 'Ready to share' : this._button.checked ? 'Starting…' : 'Off';
    }

    // Each process owns its cancellable; disable cancels all outstanding callbacks.
    _spawn(argv, onLine, onExit, input = false) {
        const proc = Gio.Subprocess.new(argv, Gio.SubprocessFlags.STDOUT_PIPE |
            Gio.SubprocessFlags.STDERR_PIPE | (input ? Gio.SubprocessFlags.STDIN_PIPE : 0));
        const record = {proc, cancel: new Gio.Cancellable(), error: '', exited: false, drained: false, errorsDrained: false};
        const finish = () => {
            if (!record.exited || !record.drained || !record.errorsDrained) return;
            this._processes.delete(record);
            if (this._alive && !record.stopped) onExit(proc.get_successful(), record.error);
        };
        this._processes.add(record);
        const read = (pipe, callback, stdout = false) => {
            const stream = new Gio.DataInputStream({base_stream: pipe});
            const next = () => stream.read_line_async(GLib.PRIORITY_DEFAULT, record.cancel, (source, result) => {
                try {
                    const [line] = source.read_line_finish_utf8(result);
                    if (line === null) {
                        if (stdout) record.drained = true;
                        else record.errorsDrained = true;
                        finish();
                        return;
                    }
                    if (this._alive && !record.stopped) callback(line);
                    if (!record.stopped) next();
                } catch (error) {
                    if (!record.cancel.is_cancelled()) console.error(error);
                }
            });
            next();
        };
        read(proc.get_stdout_pipe(), onLine, true);
        read(proc.get_stderr_pipe(), line => { record.error = line.slice(0, 300); });
        proc.wait_async(null, (source, result) => {
            try {
                source.wait_finish(result);
                record.exited = true;
                finish();
            } catch (error) { console.error(error); }
        });
        return record;
    }

    _json(line, callback) {
        try { callback(JSON.parse(line)); } catch (error) { console.error(error); }
    }

    _start() {
        this._say('Starting radio…');
        try {
            this._spawn(['owly', 'radio', 'up', '--json'], line => this._json(line, event => {
                if (event.event !== 'ready') return;
                try {
                const dir = this._downloads();
                GLib.mkdir_with_parents(dir, 0o700);
                this._receiver = this._spawn(['owly', 'receive', '--json', '--dir', dir],
                    line => this._json(line, event => this._receive(event)),
                    (_ok, error) => { this._stop(); this._say(`Receiver stopped: ${error}`); }, true);
                } catch (error) { this._stop(); this._say(error.message); }
            }), (_ok, error) => { this._stop(); this._say(`Radio stopped: ${error}`); });
        } catch (error) {
            this._stop();
            this._say(`Could not start: ${error.message}`);
        }
    }

    _receive(event) {
        if (event.event === 'ready') {
            this._ready = true;
            this._refresh.setSensitive(true);
            this._say('Ready to receive files');
            this._browse();
        } else if (event.event === 'request') {
            this._emptyIncoming.visible = false;
            const section = new PopupMenu.PopupMenuSection();
            section.actor.add_style_class_name('owly-request');
            section.addMenuItem(new PopupMenu.PopupMenuItem(`${event.sender}: ${event.items.join(', ')}`.slice(0, 220), {reactive: false}));
            section.addAction('Accept', () => this._answer(event.id, true)).add_style_class_name('owly-accept');
            section.addAction('Decline', () => this._answer(event.id, false)).add_style_class_name('owly-decline');
            this._incoming.addMenuItem(section);
            const request = {section, notification: null};
            this._requests.set(event.id, request);
            request.notification = this._notifyRequest(event);
            this._say('Waiting for your approval');
        } else if (event.event === 'withdrawn') {
            this._removeRequest(event.id);
            this._say('Incoming request expired or was withdrawn');
        } else if (event.event === 'received') {
            this._removeRequest(event.id);
            this._say(`${event.paths.length} file(s) saved to Downloads`);
            this._notify('Owly · Files received', 'Saved to Downloads.');
        } else if (event.event === 'failed') {
            this._removeRequest(event.id);
            this._say(`Transfer failed: ${event.reason}`);
        } else if (event.event === 'urls') {
            this._removeRequest(event.id);
            this._say(`Link received: ${event.urls.join(', ')}`.slice(0, 220));
        }
    }

    // CRITICAL: the banner opens expanded with its buttons, has no timeout and
    // also shows in Do Not Disturb, so we must close it when the request ends.
    _notifyRequest(event) {
        // Shell destroys a non-resident notification after its action runs.
        const notification = this._notify('Owly · Incoming files',
            `${event.sender} wants to send ${event.items.join(', ')}`.slice(0, 220),
            MessageTray.Urgency.CRITICAL, [
                ['Accept', () => this._answer(event.id, true, true)],
                ['Decline', () => this._answer(event.id, false, true)],
            ]);
        notification?.connect('destroy', () => {
            const request = this._requests.get(event.id);
            if (request?.notification === notification) request.notification = null;
        });
        return notification;
    }

    // All Owly notifications share one source, so they group together.
    _notify(title, body, urgency = MessageTray.Urgency.NORMAL, actions = []) {
        try {
            if (!this._source) {
                this._source = new MessageTray.Source({title: 'Owly', icon: this._icon});
                this._source.connect('destroy', () => { this._source = null; });
                Main.messageTray.add(this._source);
            }
            const notification = new MessageTray.Notification({source: this._source, title, body, urgency});
            for (const [label, callback] of actions) notification.addAction(label, callback);
            this._source.addNotification(notification);
            return notification;
        } catch (error) {
            console.error(error);
            return null;
        }
    }

    // fromNotification: Shell closes that notification itself after the action.
    _removeRequest(id, fromNotification = false) {
        const request = this._requests.get(id);
        if (request) {
            this._requests.delete(id);
            request.section.destroy();
            if (!fromNotification) request.notification?.destroy(MessageTray.NotificationDestroyedReason.EXPIRED);
        }
        this._emptyIncoming.visible = this._requests.size === 0;
    }

    _answer(id, accept, fromNotification = false) {
        if (Main.sessionMode.isLocked || !this._receiver || !this._requests.has(id)) return;
        this._removeRequest(id, fromNotification);
        this._say(accept ? 'Receiving files…' : 'Request declined');
        this._write(this._receiver, `${JSON.stringify({id, accept})}\n`);
    }

    // One async write at a time: GIO refuses a second pending operation on a
    // stream. Each decision is one line under PIPE_BUF, so the pipe takes it whole.
    _write(record, line) {
        record.queue ??= [];
        record.queue.push(line);
        if (record.writing) return;
        const next = () => {
            const text = record.queue.shift();
            record.writing = text !== undefined && !record.stopped;
            if (!record.writing) return;
            const bytes = new GLib.Bytes(new TextEncoder().encode(text));
            record.proc.get_stdin_pipe().write_bytes_async(bytes, GLib.PRIORITY_DEFAULT, record.cancel, (stream, result) => {
                try {
                    stream.write_bytes_finish(result);
                } catch (error) {
                    record.queue.length = 0;
                    record.writing = false;
                    if (!record.cancel.is_cancelled()) this._say(`Could not answer: ${error.message}`);
                    return;
                }
                next();
            });
        };
        next();
    }

    _browse() {
        if (!this._ready || this._browsing) return;
        this._browsing = true;
        this._devices.removeAll();
        this._refresh.setSensitive(false);
        this._say('Searching for devices…');
        const empty = new PopupMenu.PopupMenuItem('Searching for nearby Apple devices…', {reactive: false});
        this._devices.addMenuItem(empty);
        let count = 0;
        const seen = new Set();
        try {
            this._spawn(['owly', 'browse', '--json', '--seconds', '15'], line => this._json(line, device => {
                if (device.event !== 'receiver' || seen.has(device.id)) return;
                seen.add(device.id);
                if (count === 0) empty.destroy();
                count++;
                const item = this._devices.addAction(device.name, () => this._send(device));
                item.add_style_class_name('owly-device');
                item.add_child(new St.Icon({icon_name: 'go-next-symbolic', style_class: 'popup-menu-icon'}));
                item.insert_child_at_index(new St.Icon({icon_name: 'phone-symbolic', style_class: 'popup-menu-icon'}), 0);
            }), (ok, error) => {
                if (count === 0) empty.label.text = 'No devices found. Turn on AirDrop and try again.';
                this._browsing = false;
                this._refresh.setSensitive(this._ready);
                this._say(ok ? (count ? `${count} device(s) found` : 'No devices found · check AirDrop on your iPhone') : error);
            });
        } catch (error) {
            this._browsing = false;
            this._refresh.setSensitive(this._ready);
            this._say(error.message);
        }
    }

    _send(device) {
        if (!this._ready || this._sending) return;
        this._sending = true;
        this._button.menu.close();
        Main.panel.statusArea.quickSettings.menu.close();
        try {
            let files = [];
            this._spawn(['gjs', '-m', `${this.path}/chooser.js`], line => this._json(line, result => { files = result; }), ok => {
                if (!ok || !files.length) { this._sending = false; this._say('File selection cancelled'); return; }
                this._say(`Sending to ${device.name}…`);
                try {
                    let outcome = '';
                    this._spawn(['owly', 'send', '--to', device.id, '--', ...files], line => {
                        // CLI outcomes (including protocol failures) are on stdout.
                        if (line.trim()) outcome = line.trim();
                    }, (sent, error) => {
                        const reason = outcome && outcome !== 'delivered' ? outcome : error || 'The sender exited without details';
                        if (!sent) console.warn(`Owly send failed: ${reason}`);
                        const message = sent ? `Sent to ${device.name}.` : sendFailure(device.name, reason);
                        this._sending = false;
                        this._say(sent ? 'Files sent' : `Could not send: ${message}`);
                        this._notify(sent ? 'Owly · Files sent' : 'Owly · Could not send', message);
                    });
                } catch (error) { this._sending = false; this._say(error.message); }
            });
        } catch (error) { this._sending = false; this._say(error.message); }
    }

    _stop() {
        this._ready = false;
        this._browsing = false;
        this._sending = false;
        for (const record of this._processes) {
            record.stopped = true;
            record.cancel.cancel();
            // SIGTERM lets `owly radio up` release its lease and restore Wi-Fi.
            record.proc.send_signal(15);
        }
        this._processes.clear();
        this._receiver = null;
        for (const id of this._requests.keys()) this._removeRequest(id);
        this._devices.removeAll();
        this._refresh.setSensitive(false);
        this._button.checked = false;
        this._emptyDevices();
        this._say('Owly is off');
    }

    _emptyDevices() {
        this._devices.addMenuItem(new PopupMenu.PopupMenuItem(
            'Turn on sharing, then refresh nearby devices.', {reactive: false}));
    }

    // unlock-dialog: an AirDrop sender only sees this computer while
    // `owly receive` runs. Without it, locking the screen would stop the
    // receiver and release the radio, so requests sent to a locked computer
    // never arrive and sharing stays off after unlocking. While locked the
    // tile is hidden and nothing can be answered (see _lockChanged).
    // disable() always stops everything, whatever the session mode.
    disable() {
        Main.sessionMode.disconnect(this._sessionId);
        this._alive = false;
        this._stop();
        this._source?.destroy();
        this._source = null;
        this._button.destroy();
        this._indicator.destroy();
        this._indicator = null;
        this._button = null;
        this._icon = null;
    }
}
