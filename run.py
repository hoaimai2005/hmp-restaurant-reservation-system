"""Application Runner for Cơm Niêu An Nam."""

import os
import sys

_base_dir = os.path.dirname(os.path.abspath(__file__))
_venv_py = os.path.join(_base_dir, ".venv", "Scripts", "python.exe")
if os.path.isfile(_venv_py) and os.path.normcase(sys.executable) != os.path.normcase(_venv_py):
    import subprocess
    try:
        sys.exit(subprocess.call([_venv_py] + sys.argv))
    except KeyboardInterrupt:
        print("\n[INFO] Đã dừng server an toàn.")
        sys.exit(0)

_venv_site = os.path.join(_base_dir, ".venv", "Lib", "site-packages")
if os.path.isdir(_venv_site) and _venv_site not in sys.path:
    sys.path.insert(0, _venv_site)

if _base_dir not in sys.path:
    sys.path.insert(0, _base_dir)

from backend.core.app import create_app

app = create_app()

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    print(f"Starting Cơm Niêu An Nam Reservation System on port {port}...")
    try:
        app.run(host='0.0.0.0', port=port, debug=True)
    except KeyboardInterrupt:
        print("\n[INFO] Đã dừng server an toàn.")
        sys.exit(0)
