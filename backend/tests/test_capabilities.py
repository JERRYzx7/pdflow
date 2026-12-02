import capabilities as caps


def test_mode_defaults_to_desktop(monkeypatch):
    monkeypatch.delenv("PDFLOW_MODE", raising=False)
    assert caps.get_mode() == "desktop"


def test_mode_reads_env_override(monkeypatch):
    monkeypatch.setenv("PDFLOW_MODE", "cloud")
    assert caps.get_mode() == "cloud"


def test_capabilities_reports_missing_libreoffice(monkeypatch):
    monkeypatch.setattr(caps, "find_soffice", lambda: None)
    monkeypatch.setattr(caps, "has_pdf2docx", lambda: True)

    result = caps.get_capabilities()

    assert result["officeToPdf"] is False
    assert result["reason"] == "未安裝 LibreOffice"
    assert result["pdfToWord"] is True


def test_capabilities_reports_libreoffice_available(monkeypatch):
    monkeypatch.setattr(caps, "find_soffice", lambda: "/usr/bin/soffice")
    monkeypatch.setattr(caps, "has_pdf2docx", lambda: True)

    result = caps.get_capabilities()

    assert result["officeToPdf"] is True
    assert result["reason"] is None


def test_capabilities_reports_missing_pdf2docx(monkeypatch):
    monkeypatch.setattr(caps, "find_soffice", lambda: "/usr/bin/soffice")
    monkeypatch.setattr(caps, "has_pdf2docx", lambda: False)

    result = caps.get_capabilities()

    assert result["pdfToWord"] is False
    assert result["reason"] == "尚未安裝 pdf2docx"


def test_capabilities_includes_the_deployment_mode(monkeypatch):
    monkeypatch.setenv("PDFLOW_MODE", "cloud")
    monkeypatch.setattr(caps, "find_soffice", lambda: "/usr/bin/soffice")
    monkeypatch.setattr(caps, "has_pdf2docx", lambda: True)

    result = caps.get_capabilities()

    assert result["mode"] == "cloud"
