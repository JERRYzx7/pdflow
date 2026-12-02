import os

from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

import capabilities as caps
import convert

DOCX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def get_allowed_origins() -> list[str]:
    if caps.get_mode() == "desktop":
        return ["*"]
    origin = os.environ.get("PDFLOW_ALLOWED_ORIGIN")
    return [origin] if origin else []


app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/capabilities")
def get_capabilities():
    return caps.get_capabilities()


@app.post("/api/convert/office-to-pdf")
async def convert_office_to_pdf(file: UploadFile):
    data = await file.read()
    try:
        pdf_bytes = convert.office_to_pdf(data, file.filename)
    except convert.ConversionError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    return Response(content=pdf_bytes, media_type="application/pdf")


@app.post("/api/convert/pdf-to-docx")
async def convert_pdf_to_docx(file: UploadFile):
    data = await file.read()
    docx_bytes = convert.pdf_to_docx(data)
    return Response(content=docx_bytes, media_type=DOCX_MEDIA_TYPE)
