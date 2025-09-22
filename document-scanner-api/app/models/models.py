from pydantic import BaseModel
from typing import Optional, Dict


class ScanResponse(BaseModel):
    id: str
    success: bool
    error: Optional[str] = None
    
    # Cloudinary configuration info
    cloudinary_configured: bool
    config_status: Optional[Dict] = None
    
    # Cloudinary URLs (when available)
    input_image_url: Optional[str] = None
    processed_image_url: Optional[str] = None
    debug_image_url: Optional[str] = None
    
    # Cloudinary public IDs (when available)
    input_public_id: Optional[str] = None
    processed_public_id: Optional[str] = None
    debug_public_id: Optional[str] = None
    
    # Local file paths (fallback when Cloudinary not configured)
    input_image_path: Optional[str] = None
    processed_image_path: Optional[str] = None
    debug_image_path: Optional[str] = None
    
    # Base64 encoded images (always available)
    input_image_base64: Optional[str] = None
    processed_image_base64: Optional[str] = None
    debug_image_base64: Optional[str] = None
    
    # Upload errors (if any)
    input_upload_error: Optional[str] = None
    processed_upload_error: Optional[str] = None
    debug_upload_error: Optional[str] = None


class ErrorResponse(BaseModel):
    success: bool = False
    error: str
