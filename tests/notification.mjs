// Check incoming-request notifications and ordered stdin answers without GNOME Shell.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source = fs.readFileSync(new URL('../extension/extension.js', import.meta.url), 'utf8')
    .replace(/^import .*;\n/gm, '').replace('export default class Owly', 'globalThis.Owly = class Owly');

const Urgency = {LOW: 0, NORMAL: 1, HIGH: 2, CRITICAL: 3};
const Reason = {EXPIRED: 1, DISMISSED: 2, SOURCE_CLOSED: 3, REPLACED: 4};
const notifications = [];
class Notification {
    constructor({source, title, body, urgency}) {
        Object.assign(this, {source, title, body, urgency});
        this.actions = [];
        this.handlers = [];
        this.destroyed = [];
        notifications.push(this);
    }
    connect(signal, handler) { if (signal === 'destroy') this.handlers.push(handler); }
    // Shell's addAction wrapper: run the callback, then destroy (non-resident).
    addAction(label, callback) { this.actions.push({label, activate: () => { callback(); this.destroy(); }}); }
    destroy(reason = Reason.DISMISSED) {
        assert.equal(this.destroyed.length, 0, 'notification destroyed twice');
        this.destroyed.push(reason);
        for (const handler of this.handlers) handler(this, reason);
    }
}
const sources = [];
class Source {
    constructor(params) { this.params = params; this.added = []; this.handlers = []; sources.push(this); }
    connect(signal, handler) { if (signal === 'destroy') this.handlers.push(handler); }
    addNotification(n) { this.added.push(n); }
    destroy() { this.destroyedCalled = true; for (const h of this.handlers) h(this); }
}
class Section {
    constructor() { this.actor = {add_style_class_name() {}}; this.actions = {}; }
    addMenuItem() {}
    addAction(label, callback) { this.actions[label] = callback; return {add_style_class_name() {}}; }
    destroy() { this.destroyed = true; }
}
const writes = [];
let pendingWrite = null;
const stdin = {
    write_bytes_async(bytes, _priority, _cancel, callback) {
        assert.equal(pendingWrite, null, 'two writes pending on one stream');
        writes.push(new TextDecoder().decode(bytes.data));
        pendingWrite = callback;
    },
    write_bytes_finish(result) { if (result instanceof Error) throw result; },
};
const finishWrite = (result = null) => { const cb = pendingWrite; pendingWrite = null; cb(stdin, result); };
const context = vm.createContext({
    console, TextEncoder, Extension: class {}, GObject: {registerClass: c => c},
    MessageTray: {Source, Notification, Urgency, NotificationDestroyedReason: Reason},
    PopupMenu: {PopupMenuItem: class {}, PopupMenuSection: Section},
    Main: {messageTray: {add(s) { s.inTray = true; }}, sessionMode: {isLocked: false}},
    GLib: {PRIORITY_DEFAULT: 0, Bytes: class { constructor(data) { this.data = data; } }},
});
vm.runInContext(source, context);
const app = new context.Owly();
const said = [];
Object.assign(app, {
    _alive: true, _requests: new Map(), _incoming: {addMenuItem() {}}, _emptyIncoming: {visible: true},
    _say: text => said.push(text),
    _receiver: {proc: {get_stdin_pipe: () => stdin}, cancel: {is_cancelled: () => false}},
});
const request = id => app._receive({event: 'request', id, sender: "Jane's iPhone", items: ['IMG_1.jpg'], timeout: 15});

// A request shows one CRITICAL notification with both buttons; the menu is not
// opened (Main.panel is absent, so touching it would throw).
request(1);
const [first] = notifications;
assert.equal(sources.length, 1);
assert.ok(sources[0].inTray);
assert.equal(first.urgency, Urgency.CRITICAL);
assert.deepEqual(first.actions.map(a => a.label), ['Accept', 'Decline']);
assert.match(first.body, /Jane's iPhone wants to send IMG_1\.jpg/);
assert.equal(app._emptyIncoming.visible, false);

// Accept from the notification: one answer, request gone, destroyed once (by Shell).
first.actions[0].activate();
assert.deepEqual(writes, ['{"id":1,"accept":true}\n']);
assert.equal(app._requests.size, 0);
assert.deepEqual(first.destroyed, [Reason.DISMISSED]);
assert.equal(app._emptyIncoming.visible, true);
finishWrite();

// Answer from the menu: the notification closes too.
request(2);
const second = notifications[1];
app._requests.get(2).section.actions.Decline();
assert.deepEqual(second.destroyed, [Reason.EXPIRED]);
assert.equal(writes.at(-1), '{"id":2,"accept":false}\n');
finishWrite();

// Withdrawn by the sender: the notification expires, nothing is written.
request(3);
const third = notifications[2];
const before = writes.length;
app._receive({event: 'withdrawn', id: 3});
assert.deepEqual(third.destroyed, [Reason.EXPIRED]);
assert.equal(writes.length, before);

// Dismissing the banner without answering keeps the request in the menu.
request(4);
notifications[3].destroy();
assert.ok(app._requests.has(4));
assert.equal(app._requests.get(4).notification, null);
app._receive({event: 'withdrawn', id: 4}); // must not destroy it again

// Two quick answers are written one after the other, never overlapping.
request(5);
request(6);
app._answer(5, true);
app._answer(6, false);
assert.equal(writes.at(-1), '{"id":5,"accept":true}\n');
finishWrite();
assert.equal(writes.at(-1), '{"id":6,"accept":false}\n');
finishWrite();

// A failed write is reported and drops queued answers.
request(7);
app._answer(7, true);
finishWrite(new Error('Broken pipe'));
assert.equal(said.at(-1), 'Could not answer: Broken pipe');

// A second request after the source closed itself gets a new source.
sources[0].destroy();
request(8);
assert.equal(sources.length, 2);

// Locked screen: the tile hides and its menu closes; answers wait for unlock.
let menuClosed = 0;
app._button = {visible: true, menu: {close: () => menuClosed++}};
context.Main.sessionMode.isLocked = true;
app._lockChanged();
assert.equal(app._button.visible, false);
assert.equal(menuClosed, 1);
request(9);
const locked = notifications.at(-1);
const written = writes.length;
locked.actions[0].activate();
app._requests.get(9).section.actions.Accept();
assert.equal(writes.length, written);
assert.ok(app._requests.has(9), 'request kept for after unlock');
context.Main.sessionMode.isLocked = false;
app._lockChanged();
assert.equal(app._button.visible, true);
app._requests.get(9).section.actions.Accept();
assert.equal(writes.at(-1), '{"id":9,"accept":true}\n');

// Completion notices use the same Owly source as requests.
const sourcesBefore = sources.length;
app._receive({event: 'received', id: 9, paths: ['/tmp/IMG_1.jpg']});
assert.equal(sources.length, sourcesBefore);
assert.equal(notifications.at(-1).source, sources.at(-1));
assert.equal(notifications.at(-1).title, 'Owly · Files received');
assert.equal(notifications.at(-1).urgency, Urgency.NORMAL);

// Send failures read as sentences; unknown errors lose only the CLI prefix.
const sendFailure = vm.runInContext('sendFailure', context);
assert.equal(sendFailure("Jane's iPhone", 'declined'), "Jane's iPhone declined the files.");
assert.match(sendFailure("Jane's iPhone", 'owly: no AWDL peer answered as "3e70810ab100"; "Jane’s iPhone" did'), /^Jane's iPhone did not answer\./);
assert.match(sendFailure("Jane's iPhone", 'owly: no AWDL peer answered /Discover; is the receiver unlocked, with AirDrop on?'), /did not answer/);
assert.match(sendFailure("Jane's iPhone", 'owly: no such receiver found'), /did not answer/);
assert.equal(sendFailure("Jane's iPhone", 'failed: upload rejected'), 'failed: upload rejected');
assert.equal(sendFailure("Jane's iPhone", 'owly: radio busy'), 'radio busy');
console.log('Notification actions and ordered answer checks passed');
