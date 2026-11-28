import os
import subprocess
import time
import uuid
import tempfile
import logging
from typing import Tuple, Optional
import fitz  # PyMuPDF
from sqlalchemy.orm import Session
from models.document import Document
from models.enums import ProcessingStatus
from services.storage_service import get_supabase_client, SUPABASE_BUCKET_NAME

logger = logging.getLogger(__name__)

# Global lazy initializer placeholder for PaddleOCR
_ocr_engine = None


def get_ocr_engine():
    global _ocr_engine
    if _ocr_engine is None:
        from paddleocr import PaddleOCR
        try:
            _ocr_engine = PaddleOCR(use_textline_orientation=True, lang="en")
        except TypeError:
            _ocr_engine = PaddleOCR(lang="en")
    return _ocr_engine


def _windows_ocr_image(temp_path: str) -> str:
    """Offline Windows 10/11 OCR fallback via Windows.Media.Ocr."""
    escaped = temp_path.replace("'", "''")
    ps_script = f"""
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {{ $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' }})[0]
function Await($WinRtTask, $ResultType) {{
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  $netTask.Result
}}
[Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime] | Out-Null
[Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType=WindowsRuntime] | Out-Null
[Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime] | Out-Null
$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync('{escaped}')) ([Windows.Storage.StorageFile])
$stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
$decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
$res = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
$res.Lines | ForEach-Object {{ $_.Text }}
"""
    proc = subprocess.run(
        ["powershell", "-NoProfile", "-Command", ps_script],
        capture_output=True,
        text=True,
        timeout=30,
    )
    if proc.returncode == 0 and proc.stdout:
        return proc.stdout.strip()
    return ""


class OcrService:
    @staticmethod
    def extract_text_from_image(image_bytes: bytes) -> str:
        """
        Extracts text from raw image bytes using PaddleOCR, with Gemini Vision
        and Windows.Media.Ocr fallbacks if PaddleOCR is unavailable/corrupted.
        """
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as temp_file:
            temp_file.write(image_bytes)
            temp_path = temp_file.name

        try:
            # 1. Try PaddleOCR
            try:
                ocr = get_ocr_engine()
                if hasattr(ocr, "predict"):
                    res_list = list(ocr.predict(temp_path))
                    lines = []
                    for r in res_list:
                        if isinstance(r, dict) and "rec_texts" in r:
                            lines.extend(r["rec_texts"])
                        elif hasattr(r, "get") and r.get("rec_texts"):
                            lines.extend(r.get("rec_texts"))
                    if lines:
                        return "\n".join(lines)
                result = ocr.ocr(temp_path)
                extracted_lines = []
                if result and result[0]:
                    for line in result[0]:
                        if isinstance(line, (list, tuple)) and len(line) > 1:
                            extracted_lines.append(line[1][0])
                if extracted_lines:
                    return "\n".join(extracted_lines)
            except BaseException as exc:
                logger.warning("PaddleOCR failed (%s), engaging fallback OCR.", type(exc).__name__)

            # 2. Try Gemini Vision OCR fallback
            try:
                from google.genai import types
                from services.gemini_service import get_gemini_client
                from utils.config import GEMINI_MODEL

                client = get_gemini_client()
                resp = client.models.generate_content(
                    model=GEMINI_MODEL,
                    contents=[
                        types.Part.from_bytes(data=image_bytes, mime_type="image/png"),
                        "Extract all visible text from this image verbatim. Return only the extracted text.",
                    ],
                )
                if resp and resp.text and resp.text.strip():
                    return resp.text.strip()
            except Exception as g_exc:
                logger.warning("Gemini Vision OCR fallback failed: %s", type(g_exc).__name__)

            # 3. Windows offline OCR fallback
            if os.name == "nt":
                win_text = _windows_ocr_image(temp_path)
                if win_text:
                    return win_text

            return ""
        finally:
            if os.path.exists(temp_path):
                os.unlink(temp_path)

    @staticmethod
    def extract_text_from_pdf(pdf_bytes: bytes) -> str:
        """
        Converts each page of a PDF document into a high-DPI image 
        using PyMuPDF, then runs OCR on each page.
        """
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        all_pages_text = []

        for page_num in range(len(doc)):
            page = doc.load_page(page_num)

            # 1. Try native PDF text layer first (fast & dependency-free)
            native_text = (page.get_text("text") or "").strip()
            if native_text:
                all_pages_text.append(f"--- Page {page_num + 1} ---\n{native_text}")
                continue

            # 2. Fallback to image OCR for scanned pages
            pix = page.get_pixmap(dpi=150)
            image_bytes = pix.tobytes("png")

            try:
                page_text = OcrService.extract_text_from_image(image_bytes)
                if page_text.strip():
                    all_pages_text.append(f"--- Page {page_num + 1} ---\n{page_text}")
            except Exception as ocr_err:
                # Preserve non-fatal fallback if PaddleOCR is unavailable on scanned pages
                print(f"[OcrService] Image OCR fallback warning on page {page_num + 1}: {ocr_err}")

        return "\n\n".join(all_pages_text)

    @classmethod
    def process_document(
        cls,
        document_id: uuid.UUID,
        db: Session,
        user_id: Optional[uuid.UUID] = None
    ) -> Tuple[int, float]:
        """
        Downloads file from Supabase storage, runs OCR, updates PostgreSQL metadata,
        and manages status states.
        
        Returns:
            Tuple[int, float]: (number of characters extracted, processing time in seconds)
        """
        start_time = time.time()
        
        # 1. Fetch document metadata
        document = db.query(Document).filter(
            Document.id == document_id,
            Document.deleted_at == None
        ).first()
        
        if not document:
            raise ValueError(f"Document with ID {document_id} not found.")
        if user_id is not None and document.user_id != user_id:
            raise PermissionError("Not authorized to process this document.")

        # Update status to processing
        document.processing_status = ProcessingStatus.PROCESSING
        db.commit()

        try:
            # 2. Download raw file bytes from Supabase Storage (with user-scoped RLS)
            try:
                client = get_supabase_client(user_id=document.user_id)
                file_bytes = client.storage.from_(SUPABASE_BUCKET_NAME).download(
                    document.storage_path
                )
            except Exception as se:
                raise RuntimeError(f"Failed to download file from Supabase: {str(se)}")

            # 3. Detect file format and run OCR
            is_pdf = (document.mime_type or "").lower() == "application/pdf" or (document.title or "").lower().endswith(".pdf")
            
            if is_pdf:
                extracted_text = cls.extract_text_from_pdf(file_bytes)
            else:
                extracted_text = cls.extract_text_from_image(file_bytes)

            # 4. Save metadata back to PostgreSQL
            processing_time = time.time() - start_time
            document.extracted_text = extracted_text
            document.processing_status = ProcessingStatus.COMPLETED
            db.commit()
            
            return len(extracted_text), processing_time

        except Exception as e:
            db.rollback()
            # Log failure in DB
            document.processing_status = ProcessingStatus.FAILED
            document.error_message = str(e)
            db.commit()
            raise e
