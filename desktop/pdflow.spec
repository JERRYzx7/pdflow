# -*- mode: python ; coding: utf-8 -*-
import os

from PyInstaller.utils.hooks import collect_all

DESKTOP_DIR = os.path.dirname(os.path.abspath(SPEC))
REPO_ROOT = os.path.dirname(DESKTOP_DIR)
BACKEND_DIR = os.path.join(REPO_ROOT, "backend")
WEB_DIST_DIR = os.path.join(REPO_ROOT, "web", "dist")

# backend/*.py is loaded at *runtime* via a sys.path insert (see main.py), so
# PyInstaller's static import-graph analysis never sees it import fastapi,
# uvicorn, pdf2docx, etc. collect_all() pulls each of those packages in by
# name instead of relying on that analysis finding them on its own.
datas = [
    (os.path.join(BACKEND_DIR, "*.py"), "backend"),
    (WEB_DIST_DIR, "web_dist"),
]
binaries = []
hiddenimports = [
    "uvicorn.logging",
    "uvicorn.loops",
    "uvicorn.loops.auto",
    "uvicorn.protocols",
    "uvicorn.protocols.http",
    "uvicorn.protocols.http.auto",
    "uvicorn.protocols.websockets",
    "uvicorn.protocols.websockets.auto",
    "uvicorn.lifespan",
    "uvicorn.lifespan.on",
]
for pkg in ["fastapi", "starlette", "pydantic", "pydantic_core", "uvicorn", "pdf2docx", "fitz", "pymupdf", "multipart"]:
    pkg_datas, pkg_binaries, pkg_hiddenimports = collect_all(pkg)
    datas += pkg_datas
    binaries += pkg_binaries
    hiddenimports += pkg_hiddenimports

a = Analysis(
    ["main.py"],
    pathex=[],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
)

pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="pdflow",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=False,
)

coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=True,
    upx_exclude=[],
    name="pdflow",
)
