#!/usr/bin/env bash
set -euo pipefail
root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
cd "$root"
for script in scripts/*.sh; do bash -n "$script"; done
node --input-type=module --check < extension/extension.js
node --input-type=module --check < extension/chooser.js
node tests/process.mjs
node tests/notification.mjs
python3 tests/installer.py
python3 tests/backend.py
python3 tests/draft.py
python3 - <<'CHECK'
import json
from pathlib import Path
metadata = json.loads(Path('extension/metadata.json').read_text())
assert metadata['uuid'] == 'owly-quick-settings@uniqhkn.github.io'
assert 'version' not in metadata, 'extensions.gnome.org sets version itself'
assert metadata['url'] == 'https://github.com/uniqhkn/owly-gnome'
assert metadata['session-modes'] == ['user', 'unlock-dialog']
version = Path('VERSION').read_text().strip()
assert Path(f'docs/RELEASE-{version}.md').is_file(), f'docs/RELEASE-{version}.md is missing'
assert f'\n## {version}\n' in Path('CHANGELOG.md').read_text(), f'CHANGELOG.md has no {version} section'
print('Metadata checks passed')
CHECK
