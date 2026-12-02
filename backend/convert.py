import os
import subprocess
import tempfile

from pdf2docx import Converter

from capabilities import find_soffice


class ConversionError(Exception):
    pass


def office_to_pdf(data: bytes, filename: str) -> bytes:
    soffice = find_soffice()
    if soffice is None:
        raise ConversionError("未安裝 LibreOffice")

    with tempfile.TemporaryDirectory() as tmp_dir:
        src_path = os.path.join(tmp_dir, filename)
        with open(src_path, "wb") as f:
            f.write(data)

        subprocess.run(
            [soffice, "--headless", "--convert-to", "pdf", "--outdir", tmp_dir, src_path],
            check=True,
            timeout=60,
            capture_output=True,
        )

        out_path = os.path.splitext(src_path)[0] + ".pdf"
        with open(out_path, "rb") as f:
            return f.read()


def pdf_to_docx(data: bytes) -> bytes:
    with tempfile.TemporaryDirectory() as tmp_dir:
        src_path = os.path.join(tmp_dir, "input.pdf")
        out_path = os.path.join(tmp_dir, "output.docx")
        with open(src_path, "wb") as f:
            f.write(data)

        converter = Converter(src_path)
        try:
            converter.convert(out_path)
        finally:
            converter.close()

        with open(out_path, "rb") as f:
            return f.read()
