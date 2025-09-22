from fastapi import FastAPI, UploadFile, File, HTTPException, Depends
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
import os
import shutil
import cv2
import numpy as np
from typing import Optional
import uuid

from app.models.models import ScanResponse, ErrorResponse
from app.utils.document_scanner import process_image_from_bytes
from app.config.cloudinary_config import is_cloudinary_configured, get_cloudinary_config_status

# Initialize FastAPI app
app = FastAPI(
    title="Document Scanner API",
    description="API for document scanning and perspective correction",
    version="1.0.0"
)

# Setup CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods
    allow_headers=["*"],  # Allow all headers
)

# Ensure output and temp directories exist
os.makedirs("output", exist_ok=True)
os.makedirs("temp", exist_ok=True)


@app.get("/")
def read_root():
    return {"message": "Welcome to the Document Scanner API"}


@app.post("/scan/", response_model=ScanResponse)
async def scan_document(file: UploadFile = File(...)):
    """
    Scan a document image and return the processed version
    """
    try:
        # Read file content
        contents = await file.read()
        
        # Process the image using our scanner utility
        result = process_image_from_bytes(contents)
        
        if not result["success"]:
            raise HTTPException(status_code=400, detail=result["error"])
        
        # Create response object with all the data from the scanner
        response_data = ScanResponse(**result)
        
        return response_data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/health/")
def health_check():
    """
    Health check endpoint
    """
    return {"status": "healthy"}


@app.get("/cloudinary/status/")
def cloudinary_status():
    """
    Check Cloudinary configuration status
    """
    status = get_cloudinary_config_status()
    return {
        "cloudinary_configured": status["configured"],
        "details": status,
        "message": "Cloudinary is properly configured" if status["configured"] else "Cloudinary configuration incomplete"
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
