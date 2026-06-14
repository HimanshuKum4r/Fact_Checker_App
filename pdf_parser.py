"""
TRUTH LAYER - pdf_parser.py
Provides robust client/server page-by-page PDF parsing using the pypdf library.
"""
from pypdf import PdfReader
import io

def extract_text_from_pdf(pdf_buffer) -> str:
    """
    Reads the binary PDF stream and compiles text on page boundaries.
    Args:
        pdf_buffer: Bytes or file-like object (such as Streamlit UploadedFile)
    Returns:
        Compiled raw script of pages.
    """
    try:
        reader = PdfReader(pdf_buffer)
        compiled_text = []
        
        for idx, page in enumerate(reader.pages):
            text = page.extract_text()
            if text:
                compiled_text.append(text)
                
        if not compiled_text:
            raise ValueError("No extractable plain text could bo compiled. Check if document is image-only scanned.")
            
        return "\n\n".join(compiled_text)
    except Exception as e:
        raise ValueError(f"Corrupted or encrypted PDF parsing failure: {str(e)}")
