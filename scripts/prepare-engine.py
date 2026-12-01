"""Mount the upstream picker bridge while keeping the viewer's own controls."""
import sys
from pathlib import Path

source = Path(sys.argv[1]) / "src" / "main.tsx"
text = source.read_text(encoding="utf-8")
original = "import { viewer } from './app/actions';"
replacement = "import { openFiles, viewer } from './app/actions';"
if original in text:
    text = text.replace(original, replacement, 1)
    text = text.replace("  viewer,\n  store,", "  viewer,\n  store,\n  openFiles,", 1)
if replacement not in text or "  openFiles," not in text:
    raise SystemExit("The BoardLoupe picker bridge does not match this revision")
if "  setPrefs," not in text:
    text = text.replace("  openFiles,\n", "  openFiles,\n  setPrefs,\n", 1)
text = text.replace("import { store } from './app/store';", "import { setPrefs, store } from './app/store';", 1)
mount = "render(<App />, document.getElementById('app')!);"
mobile = "if (window.matchMedia('(max-width: 760px)').matches) setPrefs({ sidebar: false, inspector: false });"
if mobile not in text:
    if mount not in text:
        raise SystemExit("The BoardLoupe mount does not match this revision")
    text = text.replace(mount, f"{mobile}\n{mount}", 1)
source.write_text(text, encoding="utf-8")
