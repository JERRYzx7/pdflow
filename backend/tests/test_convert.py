import io
import os
import zipfile
from unittest.mock import MagicMock

import pymupdf
import pytest

import convert


def make_test_pdf_bytes(text: str = "Hello PDFlow") -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    data = doc.tobytes()
    doc.close()
    return data


def test_pdf_to_docx_produces_a_valid_docx_with_the_pdf_content():
    pdf_bytes = make_test_pdf_bytes("Hello PDFlow")

    docx_bytes = convert.pdf_to_docx(pdf_bytes)

    assert docx_bytes[:2] == b"PK"  # a .docx is a zip archive
    with zipfile.ZipFile(io.BytesIO(docx_bytes)) as zf:
        document_xml = zf.read("word/document.xml").decode("utf-8")
    assert "Hello PDFlow" in document_xml


def test_office_to_pdf_raises_when_libreoffice_is_not_installed(monkeypatch):
    monkeypatch.setattr(convert, "find_soffice", lambda: None)

    with pytest.raises(convert.ConversionError):
        convert.office_to_pdf(b"not a real docx", "test.docx")


def test_office_to_pdf_invokes_soffice_headless_and_returns_the_converted_bytes(monkeypatch):
    monkeypatch.setattr(convert, "find_soffice", lambda: "soffice")

    def fake_run(cmd, **kwargs):
        outdir = cmd[cmd.index("--outdir") + 1]
        src = cmd[-1]
        out_path = os.path.join(outdir, os.path.splitext(os.path.basename(src))[0] + ".pdf")
        with open(out_path, "wb") as f:
            f.write(b"%PDF-fake-output")
        return MagicMock(returncode=0)

    monkeypatch.setattr(convert.subprocess, "run", fake_run)

    result = convert.office_to_pdf(b"fake docx bytes", "test.docx")

    assert result == b"%PDF-fake-output"
