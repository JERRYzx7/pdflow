import pymupdf
from fastapi.testclient import TestClient

import main


def make_test_pdf_bytes(text: str = "Hello PDFlow") -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    data = doc.tobytes()
    doc.close()
    return data


client = TestClient(main.app)


def test_capabilities_endpoint_reports_the_real_detection_result(monkeypatch):
    monkeypatch.setattr(main.caps, "find_soffice", lambda: None)
    monkeypatch.setattr(main.caps, "has_pdf2docx", lambda: True)

    response = client.get("/api/capabilities")

    assert response.status_code == 200
    body = response.json()
    assert body == {"mode": "desktop", "officeToPdf": False, "pdfToWord": True, "reason": "未安裝 LibreOffice"}


def test_pdf_to_docx_endpoint_converts_a_real_pdf():
    pdf_bytes = make_test_pdf_bytes("Hello PDFlow")

    response = client.post(
        "/api/convert/pdf-to-docx",
        files={"file": ("test.pdf", pdf_bytes, "application/pdf")},
    )

    assert response.status_code == 200
    assert response.content[:2] == b"PK"
    assert response.headers["content-type"].startswith(
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )


def test_office_to_pdf_endpoint_returns_503_when_libreoffice_is_missing(monkeypatch):
    monkeypatch.setattr(main.convert, "find_soffice", lambda: None)

    response = client.post(
        "/api/convert/office-to-pdf",
        files={"file": ("test.docx", b"fake docx bytes", "application/octet-stream")},
    )

    assert response.status_code == 503
    assert response.json()["detail"] == "未安裝 LibreOffice"
