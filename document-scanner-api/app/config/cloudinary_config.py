import cloudinary
import cloudinary.uploader
import cloudinary.api
import os
import base64
import tempfile
from datetime import datetime
from dotenv import load_dotenv
import cv2
import numpy as np

# Load environment variables
load_dotenv()

# Configure Cloudinary
cloudinary.config(
    cloud_name=os.getenv('CLOUDINARY_CLOUD_NAME'),
    api_key=os.getenv('CLOUDINARY_API_KEY'),
    api_secret=os.getenv('CLOUDINARY_API_SECRET'),
    secure=True
)

def upload_image_to_cloudinary(image_array, filename_prefix, image_type="processed"):
    """
    Upload an image array to Cloudinary
    
    Args:
        image_array: OpenCV image array (numpy array)
        filename_prefix: Prefix for the filename (usually includes timestamp and unique ID)
        image_type: Type of image ("processed", "debug", "input")
        
    Returns:
        dict: Cloudinary upload response or error
    """
    try:
        # Encode image to bytes
        _, buffer = cv2.imencode('.jpg', image_array)
        image_bytes = buffer.tobytes()
        
        # Create filename
        filename = f"{filename_prefix}_{image_type}"
        
        # Upload to Cloudinary
        upload_result = cloudinary.uploader.upload(
            image_bytes,
            folder="document-scanner",
            public_id=filename,
            resource_type="image",
            format="jpg",
            unique_filename=True,
            overwrite=False
        )
        
        return {
            "success": True,
            "url": upload_result.get('secure_url'),
            "public_id": upload_result.get('public_id'),
            "cloudinary_response": upload_result
        }
        
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }

def upload_base64_to_cloudinary(base64_data, filename_prefix, image_type="processed"):
    """
    Upload a base64 encoded image to Cloudinary
    
    Args:
        base64_data: Base64 encoded image string
        filename_prefix: Prefix for the filename
        image_type: Type of image ("processed", "debug", "input")
        
    Returns:
        dict: Cloudinary upload response or error
    """
    try:
        # Create filename
        filename = f"{filename_prefix}_{image_type}"
        
        # Upload to Cloudinary from base64
        upload_result = cloudinary.uploader.upload(
            f"data:image/jpeg;base64,{base64_data}",
            folder="document-scanner",
            public_id=filename,
            resource_type="image",
            format="jpg",
            unique_filename=True,
            overwrite=False
        )
        
        return {
            "success": True,
            "url": upload_result.get('secure_url'),
            "public_id": upload_result.get('public_id'),
            "cloudinary_response": upload_result
        }
        
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }

def upload_file_to_cloudinary(file_path, filename_prefix, image_type="processed"):
    """
    Upload a file to Cloudinary from file path
    
    Args:
        file_path: Path to the image file
        filename_prefix: Prefix for the filename
        image_type: Type of image ("processed", "debug", "input")
        
    Returns:
        dict: Cloudinary upload response or error
    """
    try:
        # Create filename
        filename = f"{filename_prefix}_{image_type}"
        
        # Upload to Cloudinary
        upload_result = cloudinary.uploader.upload(
            file_path,
            folder="document-scanner",
            public_id=filename,
            resource_type="image",
            format="jpg",
            unique_filename=True,
            overwrite=False
        )
        
        return {
            "success": True,
            "url": upload_result.get('secure_url'),
            "public_id": upload_result.get('public_id'),
            "cloudinary_response": upload_result
        }
        
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }

def upload_bytes_to_cloudinary(image_bytes, filename_prefix, image_type="input"):
    """
    Upload raw image bytes to Cloudinary
    
    Args:
        image_bytes: Raw image bytes
        filename_prefix: Prefix for the filename
        image_type: Type of image ("processed", "debug", "input")
        
    Returns:
        dict: Cloudinary upload response or error
    """
    try:
        # Create filename
        filename = f"{filename_prefix}_{image_type}"
        
        # Create a temporary file to upload
        with tempfile.NamedTemporaryFile(suffix='.jpg', delete=False) as temp_file:
            temp_file.write(image_bytes)
            temp_file.flush()
            
            # Upload to Cloudinary
            upload_result = cloudinary.uploader.upload(
                temp_file.name,
                folder="document-scanner",
                public_id=filename,
                resource_type="image",
                format="jpg",
                unique_filename=True,
                overwrite=False
            )
            
            # Clean up temp file
            os.unlink(temp_file.name)
            
            return {
                "success": True,
                "url": upload_result.get('secure_url'),
                "public_id": upload_result.get('public_id'),
                "cloudinary_response": upload_result
            }
        
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }

def is_cloudinary_configured():
    """
    Check if Cloudinary is properly configured
    
    Returns:
        bool: True if configured, False otherwise
    """
    return all([
        os.getenv('CLOUDINARY_CLOUD_NAME'),
        os.getenv('CLOUDINARY_API_KEY'),
        os.getenv('CLOUDINARY_API_SECRET')
    ])

def get_cloudinary_config_status():
    """
    Get detailed status of Cloudinary configuration
    
    Returns:
        dict: Configuration status details
    """
    return {
        "configured": is_cloudinary_configured(),
        "cloud_name": "present" if os.getenv('CLOUDINARY_CLOUD_NAME') else "missing",
        "api_key": "present" if os.getenv('CLOUDINARY_API_KEY') else "missing", 
        "api_secret": "present" if os.getenv('CLOUDINARY_API_SECRET') else "missing"
    }