import numpy as np
import cv2
import os
import matplotlib.pyplot as plt
from scipy.spatial import distance as dist
import itertools
import math
# Import pylsd
from pylsd.lsd import lsd
import math
import base64
import uuid
from datetime import datetime
from io import BytesIO

# Import Cloudinary configuration
from app.config.cloudinary_config import (
    upload_image_to_cloudinary, 
    upload_bytes_to_cloudinary, 
    is_cloudinary_configured,
    get_cloudinary_config_status
)


def order_points(pts):
    """
    Sort points in top-left, top-right, bottom-right, bottom-left order
    """
    xSorted = pts[np.argsort(pts[:, 0]), :]
    leftMost = xSorted[:2, :]
    rightMost = xSorted[2:, :]
    leftMost = leftMost[np.argsort(leftMost[:, 1]), :]
    (tl, bl) = leftMost
    D = dist.cdist(tl[np.newaxis], rightMost, "euclidean")[0]
    (br, tr) = rightMost[np.argsort(D)[::-1], :]
    return np.array([tl, tr, br, bl], dtype="float32")


def four_point_transform(image, pts):
    """
    Apply perspective transform to obtain a top-down view of the document
    """
    rect = order_points(pts)
    (tl, tr, br, bl) = rect

    widthA = np.sqrt(((br[0] - bl[0]) ** 2) + ((br[1] - bl[1]) ** 2))
    widthB = np.sqrt(((tr[0] - tl[0]) ** 2) + ((tr[1] - tl[1]) ** 2))
    maxWidth = max(int(widthA), int(widthB))

    heightA = np.sqrt(((tr[0] - br[0]) ** 2) + ((tr[1] - br[1]) ** 2))
    heightB = np.sqrt(((tl[0] - bl[0]) ** 2) + ((tl[1] - bl[1]) ** 2))
    maxHeight = max(int(heightA), int(heightB))

    dst = np.array([
        [0, 0],
        [maxWidth - 1, 0],
        [maxWidth - 1, maxHeight - 1],
        [0, maxHeight - 1]], dtype="float32")

    M = cv2.getPerspectiveTransform(rect, dst)
    warped = cv2.warpPerspective(image, M, (maxWidth, maxHeight))

    return warped


def resize(image, width=None, height=None, inter=cv2.INTER_AREA):
    """
    Resize the image while maintaining aspect ratio
    """
    dim = None
    (h, w) = image.shape[:2]

    if width is None and height is None:
        return image

    if width is None:
        r = height / float(h)
        dim = (int(w * r), height)
    else:
        r = width / float(w)
        dim = (width, int(h * r))

    resized = cv2.resize(image, dim, interpolation=inter)
    return resized


class DocumentScanner:
    """
    A document scanner that identifies document boundaries and performs perspective correction
    """

    def __init__(self, min_quad_area_ratio=0.25, max_quad_angle_range=40):
        self.MIN_QUAD_AREA_RATIO = min_quad_area_ratio
        self.MAX_QUAD_ANGLE_RANGE = max_quad_angle_range

    def filter_corners(self, corners, min_dist=20):
        """Filters corners that are within min_dist of others"""
        def predicate(representatives, corner):
            return all(dist.euclidean(representative, corner) >= min_dist
                      for representative in representatives)

        filtered_corners = []
        for c in corners:
            if predicate(filtered_corners, c):
                filtered_corners.append(c)
        return filtered_corners

    def angle_between_vectors_degrees(self, u, v):
        """Returns the angle between two vectors in degrees"""
        return np.degrees(
            math.acos(np.dot(u, v) / (np.linalg.norm(u) * np.linalg.norm(v))))

    def get_angle(self, p1, p2, p3):
        """
        Returns the angle between the line segment from p2 to p1 
        and the line segment from p2 to p3 in degrees
        """
        a = np.radians(np.array(p1))
        b = np.radians(np.array(p2))
        c = np.radians(np.array(p3))

        avec = a - b
        cvec = c - b

        return self.angle_between_vectors_degrees(avec, cvec)

    def angle_range(self, quad):
        """
        Returns the range between max and min interior angles of quadrilateral
        """
        tl, tr, br, bl = quad
        ura = self.get_angle(tl[0], tr[0], br[0])
        ula = self.get_angle(bl[0], tl[0], tr[0])
        lra = self.get_angle(tr[0], br[0], bl[0])
        lla = self.get_angle(br[0], bl[0], tl[0])

        angles = [ura, ula, lra, lla]
        return np.ptp(angles)

    def get_corners(self, img):
        """
        Returns a list of corners found in the input image
        """
        # Using pylsd-nova instead of pylsd
        lines = lsd(img)

        corners = []
        if lines is not None:
            # separate out the horizontal and vertical lines, and draw them back onto separate canvases
            lines = lines.squeeze().astype(np.int32).tolist()
            horizontal_lines_canvas = np.zeros(img.shape, dtype=np.uint8)
            vertical_lines_canvas = np.zeros(img.shape, dtype=np.uint8)
            for line in lines:
                x1, y1, x2, y2, _ = line
                if abs(x2 - x1) > abs(y2 - y1):
                    (x1, y1), (x2, y2) = sorted(((x1, y1), (x2, y2)), key=lambda pt: pt[0])
                    cv2.line(horizontal_lines_canvas, (max(x1 - 5, 0), y1), (min(x2 + 5, img.shape[1] - 1), y2), 255, 2)
                else:
                    (x1, y1), (x2, y2) = sorted(((x1, y1), (x2, y2)), key=lambda pt: pt[1])
                    cv2.line(vertical_lines_canvas, (x1, max(y1 - 5, 0)), (x2, min(y2 + 5, img.shape[0] - 1)), 255, 2)

            lines = []

            # find the horizontal lines (connected-components -> bounding boxes -> final lines)
            (contours, hierarchy) = cv2.findContours(horizontal_lines_canvas, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
            contours = sorted(contours, key=lambda c: cv2.arcLength(c, True), reverse=True)[:2]
            horizontal_lines_canvas = np.zeros(img.shape, dtype=np.uint8)
            for contour in contours:
                contour = contour.reshape((contour.shape[0], contour.shape[2]))
                min_x = np.amin(contour[:, 0], axis=0) + 2
                max_x = np.amax(contour[:, 0], axis=0) - 2
                left_y = int(np.average(contour[contour[:, 0] == min_x][:, 1]))
                right_y = int(np.average(contour[contour[:, 0] == max_x][:, 1]))
                lines.append((min_x, left_y, max_x, right_y))
                cv2.line(horizontal_lines_canvas, (min_x, left_y), (max_x, right_y), 1, 1)
                corners.append((min_x, left_y))
                corners.append((max_x, right_y))

            # find the vertical lines (connected-components -> bounding boxes -> final lines)
            (contours, hierarchy) = cv2.findContours(vertical_lines_canvas, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
            contours = sorted(contours, key=lambda c: cv2.arcLength(c, True), reverse=True)[:2]
            vertical_lines_canvas = np.zeros(img.shape, dtype=np.uint8)
            for contour in contours:
                contour = contour.reshape((contour.shape[0], contour.shape[2]))
                min_y = np.amin(contour[:, 1], axis=0) + 2
                max_y = np.amax(contour[:, 1], axis=0) - 2
                top_x = int(np.average(contour[contour[:, 1] == min_y][:, 0]))
                bottom_x = int(np.average(contour[contour[:, 1] == max_y][:, 0]))
                lines.append((top_x, min_y, bottom_x, max_y))
                cv2.line(vertical_lines_canvas, (top_x, min_y), (bottom_x, max_y), 1, 1)
                corners.append((top_x, min_y))
                corners.append((bottom_x, max_y))

            # find the corners
            corners_y, corners_x = np.where(horizontal_lines_canvas + vertical_lines_canvas == 2)
            corners += list(zip(corners_x, corners_y))

        # remove corners in close proximity
        corners = self.filter_corners(corners)
        return corners

    def is_valid_contour(self, cnt, IM_WIDTH, IM_HEIGHT):
        """Returns True if the contour satisfies all requirements"""
        return (len(cnt) == 4 and cv2.contourArea(cnt) > IM_WIDTH * IM_HEIGHT * self.MIN_QUAD_AREA_RATIO 
                and self.angle_range(cnt) < self.MAX_QUAD_ANGLE_RANGE)

    def get_contour(self, rescaled_image):
        """
        Returns a numpy array of shape (4, 2) containing the vertices of the document
        """
        MORPH = 9
        CANNY = 84
        
        IM_HEIGHT, IM_WIDTH, _ = rescaled_image.shape
        
        # convert the image to grayscale and blur it slightly
        gray = cv2.cvtColor(rescaled_image, cv2.COLOR_BGR2GRAY)
        gray = cv2.GaussianBlur(gray, (7, 7), 0)
        
        # dilate helps to remove potential holes between edge segments
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (MORPH, MORPH))
        dilated = cv2.morphologyEx(gray, cv2.MORPH_CLOSE, kernel)
        
        # find edges and mark them in the output map using the Canny algorithm
        edged = cv2.Canny(dilated, 0, CANNY)
        test_corners = self.get_corners(edged)
        
        approx_contours = []
        
        if len(test_corners) >= 4:
            quads = []
            
            for quad in itertools.combinations(test_corners, 4):
                points = np.array(quad)
                points = order_points(points)
                points = np.array([[p] for p in points], dtype="int32")
                quads.append(points)
                
            # get top five quadrilaterals by area
            quads = sorted(quads, key=cv2.contourArea, reverse=True)[:5]
            # sort candidate quadrilaterals by their angle range
            quads = sorted(quads, key=self.angle_range)
            
            approx = quads[0]
            if self.is_valid_contour(approx, IM_WIDTH, IM_HEIGHT):
                approx_contours.append(approx)
        
        # also attempt to find contours directly from the edged image
        (cnts, hierarchy) = cv2.findContours(edged.copy(), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        cnts = sorted(cnts, key=cv2.contourArea, reverse=True)[:5]
        
        # loop over the contours
        for c in cnts:
            # approximate the contour
            approx = cv2.approxPolyDP(c, 80, True)
            if self.is_valid_contour(approx, IM_WIDTH, IM_HEIGHT):
                approx_contours.append(approx)
                break
        
        # If we did not find any valid contours, just use the whole image
        if not approx_contours:
            TOP_RIGHT = (IM_WIDTH, 0)
            BOTTOM_RIGHT = (IM_WIDTH, IM_HEIGHT)
            BOTTOM_LEFT = (0, IM_HEIGHT)
            TOP_LEFT = (0, 0)
            screenCnt = np.array([[TOP_RIGHT], [BOTTOM_RIGHT], [BOTTOM_LEFT], [TOP_LEFT]])
        
        else:
            screenCnt = max(approx_contours, key=cv2.contourArea)
            
        return screenCnt.reshape(4, 2)

    def process_image(self, image_data, output_dir='output'):
        """
        Process an image by detecting document corners and applying perspective transform
        
        Args:
            image_data: Raw image data
            output_dir: Directory to save processed image (fallback for local storage)
            
        Returns:
            dict: Containing Cloudinary URLs, base64 images and processing information
        """
        # Generate a unique filename for this processing job
        timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
        unique_id = str(uuid.uuid4())[:8]
        file_id = f"{timestamp}_{unique_id}"
        
        # Check if Cloudinary is configured
        cloudinary_configured = is_cloudinary_configured()
        config_status = get_cloudinary_config_status()
        
        # Initialize result dict
        result = {
            "id": file_id,
            "success": True,
            "cloudinary_configured": cloudinary_configured,
            "config_status": config_status
        }
        
        try:
            # Process image
            RESCALED_HEIGHT = 500.0
            
            # Calculate ratio for resizing
            ratio = image_data.shape[0] / RESCALED_HEIGHT
            orig = image_data.copy()
            rescaled_image = resize(image_data, height=int(RESCALED_HEIGHT))
            
            # Get document contour
            screenCnt = self.get_contour(rescaled_image)
            
            # Apply perspective transform
            warped = four_point_transform(orig, screenCnt * ratio)
            
            # Convert to grayscale
            gray = cv2.cvtColor(warped, cv2.COLOR_BGR2GRAY)
            
            # Sharpen image
            sharpen = cv2.GaussianBlur(gray, (0, 0), 3)
            sharpen = cv2.addWeighted(gray, 1.5, sharpen, -0.5, 0)
            
            # Apply adaptive threshold for black and white effect
            thresh = cv2.adaptiveThreshold(sharpen, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 21, 15)
            
            # Create visualization with contour for debugging
            debug_image = orig.copy()
            cv2.drawContours(debug_image, [np.array(screenCnt * ratio, dtype=np.int32)], -1, (0, 255, 0), 2)
            
            # Convert images to base64 for fallback
            _, buffer_output = cv2.imencode('.jpg', thresh)
            output_base64 = base64.b64encode(buffer_output).decode('utf-8')
            
            _, buffer_debug = cv2.imencode('.jpg', debug_image)
            debug_base64 = base64.b64encode(buffer_debug).decode('utf-8')
            
            _, buffer_input = cv2.imencode('.jpg', orig)
            input_base64 = base64.b64encode(buffer_input).decode('utf-8')
            
            # Add base64 data to result
            result.update({
                "processed_image_base64": output_base64,
                "debug_image_base64": debug_base64,
                "input_image_base64": input_base64
            })
            
            if cloudinary_configured:
                # Upload to Cloudinary
                print(f"Uploading images to Cloudinary for job: {file_id}")
                
                # Upload input image
                input_upload = upload_image_to_cloudinary(orig, file_id, "input")
                if input_upload["success"]:
                    result["input_image_url"] = input_upload["url"]
                    result["input_public_id"] = input_upload["public_id"]
                    print(f"Input image uploaded to: {input_upload['url']}")
                else:
                    print(f"Failed to upload input image: {input_upload['error']}")
                    result["input_upload_error"] = input_upload["error"]
                
                # Upload processed image
                processed_upload = upload_image_to_cloudinary(thresh, file_id, "processed")
                if processed_upload["success"]:
                    result["processed_image_url"] = processed_upload["url"]
                    result["processed_public_id"] = processed_upload["public_id"]
                    print(f"Processed image uploaded to: {processed_upload['url']}")
                else:
                    print(f"Failed to upload processed image: {processed_upload['error']}")
                    result["processed_upload_error"] = processed_upload["error"]
                
                # Upload debug image
                debug_upload = upload_image_to_cloudinary(debug_image, file_id, "debug")
                if debug_upload["success"]:
                    result["debug_image_url"] = debug_upload["url"]
                    result["debug_public_id"] = debug_upload["public_id"]
                    print(f"Debug image uploaded to: {debug_upload['url']}")
                else:
                    print(f"Failed to upload debug image: {debug_upload['error']}")
                    result["debug_upload_error"] = debug_upload["error"]
                    
            else:
                # Fallback to local storage if Cloudinary is not configured
                print(f"Cloudinary not configured, saving to local storage: {file_id}")
                
                # Save input image to temp folder
                temp_path = f"temp/{file_id}_input.jpg"
                cv2.imwrite(temp_path, orig)
                result["input_image_path"] = temp_path
                
                # Save processed image
                output_path = f"{output_dir}/{file_id}_output.jpg"
                cv2.imwrite(output_path, thresh)
                result["processed_image_path"] = output_path
                
                # Save debug image
                debug_path = f"{output_dir}/{file_id}_debug.jpg"
                cv2.imwrite(debug_path, debug_image)
                result["debug_image_path"] = debug_path
                
                # Ensure output directory exists
                os.makedirs(output_dir, exist_ok=True)
                os.makedirs("temp", exist_ok=True)
                
            return result
            
        except Exception as e:
            return {
                "success": False, 
                "error": str(e),
                "id": file_id,
                "cloudinary_configured": cloudinary_configured
            }


def process_image_from_file(file_path):
    """Helper function to process an image from a file path"""
    scanner = DocumentScanner()
    image = cv2.imread(file_path)
    if image is None:
        return {"success": False, "error": "Failed to load image"}
    
    return scanner.process_image(image)


def process_image_from_bytes(image_data):
    """Helper function to process an image from bytes data"""
    try:
        # Convert bytes to numpy array
        nparr = np.frombuffer(image_data, np.uint8)
        image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
        if image is None:
            return {"success": False, "error": "Failed to decode image from bytes"}
        
        scanner = DocumentScanner()
        return scanner.process_image(image)
    except Exception as e:
        return {"success": False, "error": str(e)}
