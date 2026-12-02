import importlib.util
import os
import shutil


def get_mode() -> str:
    return os.environ.get("PDFLOW_MODE", "desktop")


def find_soffice() -> str | None:
    return shutil.which("soffice") or shutil.which("libreoffice")


def has_pdf2docx() -> bool:
    return importlib.util.find_spec("pdf2docx") is not None


def get_capabilities() -> dict:
    soffice_path = find_soffice()
    pdf2docx_available = has_pdf2docx()

    reason = None
    if soffice_path is None:
        reason = "未安裝 LibreOffice"
    elif not pdf2docx_available:
        reason = "尚未安裝 pdf2docx"

    return {
        "mode": get_mode(),
        "officeToPdf": soffice_path is not None,
        "pdfToWord": pdf2docx_available,
        "reason": reason,
    }
