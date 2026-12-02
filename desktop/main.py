import http.server
import os
import socket
import sys
import threading
from functools import partial

import uvicorn
import webview

if getattr(sys, "frozen", False):
    # PyInstaller one-folder build: bundled backend/ and web_dist/ (see pdflow.spec's
    # `datas`) live under sys._MEIPASS, not necessarily next to the executable itself
    # (newer PyInstaller defaults to an `_internal/` subfolder for onedir builds).
    APP_DIR = sys._MEIPASS
    BACKEND_DIR = os.path.join(APP_DIR, "backend")
    WEB_DIST_DIR = os.path.join(APP_DIR, "web_dist")
else:
    DESKTOP_DIR = os.path.dirname(os.path.abspath(__file__))
    REPO_ROOT = os.path.dirname(DESKTOP_DIR)
    BACKEND_DIR = os.path.join(REPO_ROOT, "backend")
    WEB_DIST_DIR = os.path.join(REPO_ROOT, "web", "dist")

sys.path.insert(0, BACKEND_DIR)

import main as backend_main  # noqa: E402 (must come after the sys.path setup above)


def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def start_backend(port: int) -> None:
    uvicorn.run(backend_main.app, host="127.0.0.1", port=port, log_level="warning")


def write_config_js(backend_port: int) -> None:
    config_path = os.path.join(WEB_DIST_DIR, "config.js")
    with open(config_path, "w", encoding="utf-8") as f:
        f.write(f'window.__PDFLOW_API_BASE_URL__ = "http://127.0.0.1:{backend_port}";\n')


def start_static_server() -> int:
    port = find_free_port()
    handler = partial(http.server.SimpleHTTPRequestHandler, directory=WEB_DIST_DIR)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return port


def prepare() -> tuple[int, int]:
    """Starts the backend and a static file server for the built frontend.

    Returns (backend_port, static_port). Split out from main() so it can run
    (and be checked against real HTTP requests) without also opening a GUI
    window, which needs a display this isn't guaranteed to have.
    """
    if not os.path.isdir(WEB_DIST_DIR):
        raise SystemExit(
            f"找不到前端建置輸出：{WEB_DIST_DIR}\n請先在 web/ 執行 `npm run build` 再啟動桌面版。"
        )

    backend_port = find_free_port()
    threading.Thread(target=start_backend, args=(backend_port,), daemon=True).start()
    write_config_js(backend_port)

    static_port = start_static_server()
    return backend_port, static_port


def main() -> None:
    _backend_port, static_port = prepare()
    webview.create_window("PDFlow", f"http://127.0.0.1:{static_port}/")
    webview.start()


if __name__ == "__main__":
    main()
