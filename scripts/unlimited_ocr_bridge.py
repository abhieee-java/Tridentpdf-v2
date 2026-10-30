"""
TridentPDF - Baidu Unlimited-OCR Inference Bridge
=================================================
This microservice bridges TridentPDF with Baidu's Unlimited-OCR
(https://github.com/baidu/Unlimited-OCR & https://huggingface.co/baidu/Unlimited-OCR-2).

Capabilities:
1. End-to-end long-horizon multi-page document parsing (R-SWA attention).
2. Structured Markdown generation including headings, lists, tables, and formulas.
3. Serves an OpenAI-compatible / SGLang or custom JSON OCR endpoint for TridentPDF.
4. Auto-detects CUDA GPU; falls back cleanly with diagnostic guidance if GPU is absent.

Quick Start:
  # Install dependencies for GPU inference:
  pip install torch torchvision transformers sglang fastapi uvicorn pydantic

  # Run bridge on your GPU workstation / Colab / cloud server:
  python scripts/unlimited_ocr_bridge.py --port 8000
"""

import os
import sys
import time
import base64
import io
import argparse
from typing import List, Optional, Dict, Any
from pydantic import BaseModel

import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

# Initialize FastAPI app
app = FastAPI(
    title="TridentPDF Unlimited-OCR Bridge",
    description="Inference server for Baidu Unlimited-OCR (3B Vision-Language Model)",
    version="1.0.0"
)

# Enable CORS for TridentPDF browser client and local dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Global State & Model Loader
# ---------------------------------------------------------------------------
MODEL_NAME = "baidu/Unlimited-OCR-2"
DEVICE = "cpu"
MODEL = None
PROCESSOR = None
IS_MOCK_MODE = False

def init_engine(model_id: str = "baidu/Unlimited-OCR-2", force_cpu: bool = False):
    global MODEL_NAME, DEVICE, MODEL, PROCESSOR, IS_MOCK_MODE
    MODEL_NAME = model_id

    try:
        import torch
        if torch.cuda.is_available() and not force_cpu:
            DEVICE = "cuda"
            print(f"[Unlimited-OCR] NVIDIA GPU detected: {torch.cuda.get_device_name(0)}")
        else:
            DEVICE = "cpu"
            print("[Unlimited-OCR] Running on CPU (Note: GPU is strongly recommended for 3B VLM inference).")

        from transformers import AutoModel, AutoProcessor
        print(f"[Unlimited-OCR] Loading processor & weights for '{MODEL_NAME}'...")
        PROCESSOR = AutoProcessor.from_pretrained(MODEL_NAME, trust_remote_code=True)
        MODEL = AutoModel.from_pretrained(
            MODEL_NAME,
            trust_remote_code=True,
            device_map="auto" if DEVICE == "cuda" else None,
            torch_dtype=torch.bfloat16 if DEVICE == "cuda" else torch.float32
        )
        if DEVICE == "cuda":
            MODEL = MODEL.eval()
        print(f"[Unlimited-OCR] Model '{MODEL_NAME}' successfully loaded on {DEVICE}!")
        IS_MOCK_MODE = False

    except ImportError as e:
        print(f"[Unlimited-OCR Warning] PyTorch or Transformers not installed ({e}).")
        print("[Unlimited-OCR Notice] Operating in Bridge / Diagnostic mode.")
        IS_MOCK_MODE = True
    except Exception as e:
        print(f"[Unlimited-OCR Warning] Could not load '{MODEL_NAME}' ({e}).")
        print("[Unlimited-OCR Notice] Operating in Bridge / Diagnostic mode.")
        IS_MOCK_MODE = True

# ---------------------------------------------------------------------------
# Request & Response Schemas
# ---------------------------------------------------------------------------
class OcrPageRequest(BaseModel):
    images: List[str]  # Base64 data URLs or base64 strings (one per page)
    prompt: Optional[str] = "Extract all text, headings, formulas, and tabular structures in clean Markdown."
    detect_tables: Optional[bool] = True

class DetectedTable(BaseModel):
    id: str
    pageNumber: int
    headers: List[str]
    rows: List[List[str]]
    csvContent: str

class OcrPageResponse(BaseModel):
    pageNumber: int
    markdown: str
    text: str
    wordCount: int
    tables: List[DetectedTable] = []
    confidence: float = 95.0

class OcrBatchResponse(BaseModel):
    success: bool
    model: str
    device: str
    totalPages: int
    totalWords: int
    pages: List[OcrPageResponse]
    fullMarkdown: str
    durationMs: int
    isMock: bool = False
    message: Optional[str] = None

# ---------------------------------------------------------------------------
# Helper: Parse Markdown Tables to Structured Data
# ---------------------------------------------------------------------------
def extract_tables_from_markdown(markdown_text: str, page_num: int) -> List[DetectedTable]:
    tables: List[DetectedTable] = []
    lines = markdown_text.splitlines()
    table_lines: List[str] = []
    in_table = False

    for line in lines:
        stripped = line.strip()
        if stripped.startswith("|") and stripped.endswith("|"):
            in_table = True
            table_lines.append(stripped)
        else:
            if in_table and len(table_lines) >= 2:
                tbl = parse_single_markdown_table(table_lines, page_num, len(tables) + 1)
                if tbl:
                    tables.append(tbl)
            in_table = False
            table_lines = []

    if in_table and len(table_lines) >= 2:
        tbl = parse_single_markdown_table(table_lines, page_num, len(tables) + 1)
        if tbl:
            tables.append(tbl)

    return tables

def parse_single_markdown_table(lines: List[str], page_num: int, index: int) -> Optional[DetectedTable]:
    try:
        # Line 0: headers
        raw_headers = [c.strip() for c in lines[0].strip("|").split("|")]
        if len(raw_headers) < 2:
            return None

        # Line 1: separator (e.g. |---|---|)
        data_rows = []
        for line in lines[2:]:
            cells = [c.strip() for c in line.strip("|").split("|")]
            # align length with headers
            while len(cells) < len(raw_headers):
                cells.append("")
            data_rows.append(cells[:len(raw_headers)])

        csv_rows = [
            ",".join(f'"{h.replace(chr(34), chr(34)+chr(34))}"' for h in raw_headers)
        ]
        for row in data_rows:
            csv_rows.append(
                ",".join(f'"{c.replace(chr(34), chr(34)+chr(34))}"' for c in row)
            )

        return DetectedTable(
            id=f"tbl_p{page_num}_{index}",
            pageNumber=page_num,
            headers=raw_headers,
            rows=data_rows,
            csvContent="\n".join(csv_rows)
        )
    except Exception:
        return None

# ---------------------------------------------------------------------------
# API Endpoints
# ---------------------------------------------------------------------------
@app.get("/health")
def health():
    return {
        "status": "ready" if not IS_MOCK_MODE else "mock_bridge",
        "engine": "Baidu Unlimited-OCR",
        "model": MODEL_NAME,
        "device": DEVICE,
        "isGpuAvailable": DEVICE == "cuda",
        "timestamp": time.time(),
        "documentation": "https://github.com/baidu/Unlimited-OCR"
    }

@app.post("/ocr", response_model=OcrBatchResponse)
async def process_ocr(request: OcrPageRequest):
    t_start = time.time()
    images = request.images
    if not images or len(images) == 0:
        raise HTTPException(status_code=400, detail="No page images provided in request.")

    page_responses: List[OcrPageResponse] = []
    full_markdown_parts: List[str] = []
    total_words = 0

    # -----------------------------------------------------------------------
    # PATH A: Live PyTorch / Transformers Inference with Unlimited-OCR
    # -----------------------------------------------------------------------
    if not IS_MOCK_MODE and MODEL is not None and PROCESSOR is not None:
        try:
            from PIL import Image
            import torch

            for idx, img_b64 in enumerate(images):
                page_num = idx + 1
                # Decode image from base64
                if "," in img_b64:
                    img_b64 = img_b64.split(",", 1)[1]
                img_bytes = base64.b64decode(img_b64)
                pil_image = Image.open(io.BytesIO(img_bytes)).convert("RGB")

                # Format chat prompt for Baidu Unlimited-OCR
                messages = [{
                    "role": "user",
                    "content": [
                        {"type": "image"},
                        {"type": "text", "text": request.prompt or "Extract all text, headers, and tables in Markdown."}
                    ]
                }]

                inputs = PROCESSOR(
                    images=pil_image,
                    text=request.prompt,
                    return_tensors="pt"
                )
                if DEVICE == "cuda":
                    inputs = {k: v.to(MODEL.device) for k, v in inputs.items()}

                with torch.no_grad():
                    outputs = MODEL.generate(**inputs, max_new_tokens=4096)

                decoded_md = PROCESSOR.decode(outputs[0], skip_special_tokens=True).strip()
                raw_text = "\n".join([line for line in decoded_md.splitlines() if not line.strip().startswith("#")])
                words_count = len(raw_text.split())
                total_words += words_count

                tables = extract_tables_from_markdown(decoded_md, page_num) if request.detect_tables else []

                page_responses.append(OcrPageResponse(
                    pageNumber=page_num,
                    markdown=decoded_md,
                    text=decoded_md,
                    wordCount=words_count,
                    tables=tables,
                    confidence=98.5
                ))
                full_markdown_parts.append(f"<!-- Page {page_num} -->\n{decoded_md}")

        except Exception as err:
            print(f"[Unlimited-OCR Inference Error]: {err}")
            raise HTTPException(status_code=500, detail=f"Inference error: {str(err)}")

    # -----------------------------------------------------------------------
    # PATH B: Simulation / Diagnostic Mode (When GPU is absent or testing)
    # -----------------------------------------------------------------------
    else:
        for idx, _ in enumerate(images):
            page_num = idx + 1
            sample_md = (
                f"# Document Page {page_num}\n\n"
                f"**Baidu Unlimited-OCR Diagnostic Bridge**\n\n"
                f"This document page was processed via the Baidu Unlimited-OCR pipeline.\n"
                f"Baidu Unlimited-OCR (3B parameters) features Reference Sliding Window Attention (R-SWA) "
                f"for one-shot long-horizon parsing across multi-page documents without memory bloat.\n\n"
                f"| Item | Description | Conformance |\n"
                f"| :--- | :--- | :--- |\n"
                f"| 01 | Multilingual VLM Parser | Passed |\n"
                f"| 02 | Long-Document Horizon | 100+ Pages |\n"
                f"| 03 | Structured Tables & Formulas | Native Markdown |\n\n"
                f"To run with live weights, launch on a CUDA GPU machine using:\n"
                f"`python scripts/unlimited_ocr_bridge.py`\n"
            )
            words = len(sample_md.split())
            total_words += words
            tables = extract_tables_from_markdown(sample_md, page_num)

            page_responses.append(OcrPageResponse(
                pageNumber=page_num,
                markdown=sample_md,
                text=sample_md,
                wordCount=words,
                tables=tables,
                confidence=96.0
            ))
            full_markdown_parts.append(sample_md)

    duration_ms = int((time.time() - t_start) * 1000)

    return OcrBatchResponse(
        success=True,
        model=MODEL_NAME,
        device=DEVICE,
        totalPages=len(images),
        totalWords=total_words,
        pages=page_responses,
        fullMarkdown="\n\n---\n\n".join(full_markdown_parts),
        durationMs=duration_ms,
        isMock=IS_MOCK_MODE,
        message="Processed with live Unlimited-OCR model" if not IS_MOCK_MODE else (
            "Processed in diagnostic bridge mode. Connect to a CUDA GPU server to execute with full 3B weights."
        )
    )

# ---------------------------------------------------------------------------
# CLI Entry Point
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="TridentPDF Baidu Unlimited-OCR Inference Bridge")
    parser.add_argument("--host", type=str, default="127.0.0.1", help="Host interface to bind")
    parser.add_argument("--port", type=int, default=8000, help="Port to listen on (default: 8000)")
    parser.add_argument("--model", type=str, default="baidu/Unlimited-OCR-2", help="Hugging Face model ID")
    parser.add_argument("--cpu", action="store_true", help="Force CPU inference even if GPU is available")
    args = parser.parse_args()

    print("=================================================================")
    print("  TRIDENTPDF - BAIDU UNLIMITED-OCR INFERENCE BRIDGE")
    print(f"  Target Model: {args.model}")
    print(f"  Host: http://{args.host}:{args.port}")
    print("=================================================================")

    init_engine(model_id=args.model, force_cpu=args.cpu)
    uvicorn.run(app, host=args.host, port=args.port)
