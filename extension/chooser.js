#!@GJS@ -m
// GTK runs out of process: GTK must never be imported into GNOME Shell.
// Prints the chosen paths as one JSON array; [] when cancelled.
import Gtk from 'gi://Gtk?version=4.0';
import Gio from 'gi://Gio';

const app = new Gtk.Application({application_id: 'io.github.uniqhkn.OwlyFileChooser', flags: Gio.ApplicationFlags.NON_UNIQUE});
app.connect('activate', () => {
    const dialog = new Gtk.FileDialog({title: 'Choose files to send', accept_label: 'Send'});
    app.hold();
    dialog.open_multiple(null, null, (_dialog, result) => {
        const paths = [];
        try {
            const files = dialog.open_multiple_finish(result);
            for (let i = 0; i < files.get_n_items(); i++) {
                const path = files.get_item(i).get_path();
                if (path) paths.push(path);
            }
        } catch (error) {
            if (!error.matches(Gtk.DialogError, Gtk.DialogError.DISMISSED)) printerr(error.message);
        }
        print(JSON.stringify(paths));
        app.release();
    });
});
app.run([]);
