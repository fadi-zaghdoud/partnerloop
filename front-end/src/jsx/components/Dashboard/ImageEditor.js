import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Button, Row, Col, Form, Card, ButtonGroup, Overlay, Tooltip } from 'react-bootstrap';
import { FaSave, FaTimes, FaSearchPlus, FaSearchMinus, FaUndo, FaQuestion } from 'react-icons/fa';
import { MdRotateLeft, MdRotateRight } from 'react-icons/md';

import './ImageEditor.css';
import './crop-instructions.css';

/**
 * Windows-style Image Editor component with intuitive mouse-based cropping (fixed 4:3 aspect ratio)
 */
const ImageEditor = ({ imageUrl, onSave, onCancel }) => {
  const [rotation, setRotation] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [aspectRatio] = useState(4 / 3); // Fixed 4:3 aspect ratio
  const [originalImageDimensions, setOriginalImageDimensions] = useState({ width: 0, height: 0 });
  const [imageLoaded, setImageLoaded] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const [cropRect, setCropRect] = useState({ left: 0, top: 0, width: 0, height: 0 });
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const [fileUrl, setFileUrl] = useState(imageUrl instanceof File ? URL.createObjectURL(imageUrl) : imageUrl);

  const imageContainerRef = useRef(null);
  const imageRef = useRef(null);
  const cropFrameRef = useRef(null);
  const helpButtonRef = useRef(null);

  // Load image dimensions
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      setOriginalImageDimensions({ width: img.width, height: img.height });
      setImageLoaded(true);
    };
    img.onerror = () => console.error('Failed to load image');
    img.src = fileUrl;

    return () => {
      if (imageUrl instanceof File) {
        URL.revokeObjectURL(fileUrl);
      }
    };
  }, [fileUrl, imageUrl]);

  // Initialize crop area and fit image to container
  useEffect(() => {
    if (!imageLoaded || !imageContainerRef.current) return;

    const container = imageContainerRef.current;
    const containerRect = container.getBoundingClientRect();
    const containerWidth = containerRect.width;
    const containerHeight = containerRect.height;

    setContainerSize({ width: containerWidth, height: containerHeight });

    const imgWidth = originalImageDimensions.width;
    const imgHeight = originalImageDimensions.height;

    let displayWidth, displayHeight;
    if (imgWidth / imgHeight > containerWidth / containerHeight) {
      displayWidth = containerWidth * 0.9;
      displayHeight = (imgHeight / imgWidth) * displayWidth;
    } else {
      displayHeight = containerHeight * 0.9;
      displayWidth = (imgWidth / imgHeight) * displayHeight;
    }

    setImageSize({ width: displayWidth, height: displayHeight });
    setZoom(displayWidth / imgWidth);

    // Adjusted crop position based on red dots in the image
    const adjustedLeft = displayWidth * 0.25; // Approximately 25% from left
    const adjustedTop = displayHeight * 0.35; // Approximately 35% from top
    const adjustedWidth = displayWidth * 0.5; // Approximately 50% width
    const adjustedHeight = adjustedWidth / (4 / 3); // Enforce 4:3 aspect ratio

    setCropRect({
      left: adjustedLeft,
      top: adjustedTop,
      width: adjustedWidth,
      height: adjustedHeight,
    });
  }, [imageLoaded, originalImageDimensions]);

  // Handle mouse/touch drag
  const handleMouseDown = (e, handle) => {
    e.preventDefault();
    e.stopPropagation();

    if (!imageContainerRef.current) return;

    const containerRect = imageContainerRef.current.getBoundingClientRect();
    const offsetX = (containerRect.width - imageSize.width) / 2;
    const offsetY = (containerRect.height - imageSize.height) / 2;

    const startX = e.clientX || (e.touches && e.touches[0].clientX);
    const startY = e.clientY || (e.touches && e.touches[0].clientY);
    const initialCrop = { ...cropRect };

    const handleDocumentMouseMove = (moveEvent) => {
      moveEvent.preventDefault();
      moveEvent.stopPropagation();

      const mouseX = moveEvent.clientX || (moveEvent.touches && moveEvent.touches[0].clientX);
      const mouseY = moveEvent.clientY || (moveEvent.touches && moveEvent.touches[0].clientY);
      const relMouseX = mouseX - containerRect.left - offsetX;
      const relMouseY = mouseY - containerRect.top - offsetY;

      setCropRect((prev) => {
        let newLeft = prev.left;
        let newTop = prev.top;
        let newWidth = prev.width;
        let newHeight = prev.height;

        const maxX = imageSize.width;
        const maxY = imageSize.height;

        switch (handle) {
          case 'nw':
            newLeft = Math.max(0, Math.min(initialCrop.left + initialCrop.width - 20, relMouseX));
            newTop = Math.max(0, Math.min(initialCrop.top + initialCrop.height - 20, relMouseY));
            newWidth = initialCrop.left + initialCrop.width - newLeft;
            newHeight = newWidth / aspectRatio;
            if (newTop + newHeight > maxY) {
              newHeight = maxY - newTop;
              newWidth = newHeight * aspectRatio;
              newLeft = initialCrop.left + initialCrop.width - newWidth;
            }
            break;
          case 'n':
            newTop = Math.max(0, Math.min(initialCrop.top + initialCrop.height - 20, relMouseY));
            newHeight = initialCrop.top + initialCrop.height - newTop;
            newWidth = newHeight * aspectRatio;
            
            // Center the width adjustment
            const widthDiff = newWidth - initialCrop.width;
            newLeft = Math.max(0, initialCrop.left - (widthDiff / 2));
            
            // Check if we're going beyond max width
            if (newLeft + newWidth > maxX) {
              newWidth = maxX - newLeft;
              newHeight = newWidth / aspectRatio;
              newTop = initialCrop.top + initialCrop.height - newHeight;
            }
            break;
          case 'ne':
            newTop = Math.max(0, Math.min(initialCrop.top + initialCrop.height - 20, relMouseY));
            newWidth = Math.max(20, Math.min(maxX - initialCrop.left, relMouseX - initialCrop.left));
            newHeight = newWidth / aspectRatio;
            if (newTop + newHeight > maxY) {
              newHeight = maxY - newTop;
              newWidth = newHeight * aspectRatio;
            }
            break;
          case 'e':
            newWidth = Math.max(20, Math.min(maxX - initialCrop.left, relMouseX - initialCrop.left));
            newHeight = newWidth / aspectRatio;
            
            // Center the height adjustment
            const eHeightDiff = newHeight - initialCrop.height;
            newTop = Math.max(0, initialCrop.top - (eHeightDiff / 2));
            
            // Check boundaries
            if (newTop + newHeight > maxY) {
              newHeight = maxY - newTop;
              newWidth = newHeight * aspectRatio;
            }
            break;
          case 'se':
            newWidth = Math.max(20, Math.min(maxX - initialCrop.left, relMouseX - initialCrop.left));
            newHeight = newWidth / aspectRatio;
            if (newTop + newHeight > maxY) {
              newHeight = maxY - newTop;
              newWidth = newHeight * aspectRatio;
            }
            break;
          case 's':
            newHeight = Math.max(20, Math.min(maxY - initialCrop.top, relMouseY - initialCrop.top));
            newWidth = newHeight * aspectRatio;
            
            // Center the width adjustment
            const sWidthDiff = newWidth - initialCrop.width;
            newLeft = Math.max(0, initialCrop.left - (sWidthDiff / 2));
            
            // Check boundaries
            if (newLeft + newWidth > maxX) {
              newWidth = maxX - newLeft;
              newHeight = newWidth / aspectRatio;
            }
            break;
          case 'sw':
            newLeft = Math.max(0, Math.min(initialCrop.left + initialCrop.width - 20, relMouseX));
            newWidth = initialCrop.left + initialCrop.width - newLeft;
            newHeight = newWidth / aspectRatio;
            if (newTop + newHeight > maxY) {
              newHeight = maxY - newTop;
              newWidth = newHeight * aspectRatio;
              newLeft = initialCrop.left + initialCrop.width - newWidth;
            }
            break;
          case 'w':
            newLeft = Math.max(0, Math.min(initialCrop.left + initialCrop.width - 20, relMouseX));
            newWidth = initialCrop.left + initialCrop.width - newLeft;
            newHeight = newWidth / aspectRatio;
            
            // Center the height adjustment
            const wHeightDiff = newHeight - initialCrop.height;
            newTop = Math.max(0, initialCrop.top - (wHeightDiff / 2));
            
            // Check boundaries
            if (newTop + newHeight > maxY) {
              newHeight = maxY - newTop;
              newWidth = newHeight * aspectRatio;
              newLeft = initialCrop.left + initialCrop.width - newWidth;
            }
            break;
          default:
            return prev;
        }

        newWidth = Math.max(20, newWidth);
        newHeight = Math.max(20, newHeight);

        const newCrop = { left: newLeft, top: newTop, width: newWidth, height: newHeight };
        console.log(`Drag update: handle=${handle}, new crop:`, newCrop);
        return newCrop;
      });
    };

    const handleDocumentMouseUp = (upEvent) => {
      if (upEvent) {
        upEvent.preventDefault();
        upEvent.stopPropagation();
      }
      document.removeEventListener('mousemove', handleDocumentMouseMove);
      document.removeEventListener('mouseup', handleDocumentMouseUp);
      document.removeEventListener('touchmove', handleDocumentMouseMove);
      document.removeEventListener('touchend', handleDocumentMouseUp);
    };

    document.addEventListener('mousemove', handleDocumentMouseMove, { passive: false });
    document.addEventListener('mouseup', handleDocumentMouseUp);
    document.addEventListener('touchmove', handleDocumentMouseMove, { passive: false });
    document.addEventListener('touchend', handleDocumentMouseUp);
  };

  // Create cropped image
  const createCroppedImage = useCallback(async () => {
    if (!imageRef.current || !cropRect || !imageLoaded) return null;

    try {
      const imgWidth = originalImageDimensions.width;
      const imgHeight = originalImageDimensions.height;
      const scaleX = imgWidth / imageSize.width;
      const scaleY = imgHeight / imageSize.height;

      const cropX = cropRect.left * scaleX;
      const cropY = cropRect.top * scaleY;
      const cropWidth = cropRect.width * scaleX;
      const cropHeight = cropRect.height * scaleX / aspectRatio; // Enforce 4:3

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      canvas.width = cropWidth;
      canvas.height = cropHeight;

      const image = new Image();
      image.src = fileUrl;

      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error('Image failed to load'));
      });

      ctx.save();
      if (rotation !== 0) {
        if (rotation === 90 || rotation === 270) {
          canvas.width = cropHeight;
          canvas.height = cropWidth;
        }
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((rotation * Math.PI) / 180);
        ctx.drawImage(
          image,
          cropX, cropY, cropWidth, cropHeight,
          -cropWidth / 2, -cropHeight / 2, cropWidth, cropHeight
        );
      } else {
        ctx.drawImage(
          image,
          cropX, cropY, cropWidth, cropHeight,
          0, 0, cropWidth, cropHeight
        );
      }
      ctx.restore();

      return new Promise((resolve) => {
        canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.95);
      });
    } catch (e) {
      console.error('Error creating cropped image:', e);
      return null;
    }
  }, [cropRect, fileUrl, rotation, originalImageDimensions, imageSize, imageLoaded, aspectRatio]);

  // Handle rotation
  const handleRotate = (degrees) => {
    setRotation((prev) => {
      const newRotation = (prev + degrees) % 360;
      return newRotation < 0 ? 360 + newRotation : newRotation;
    });
  };

  // Reset edits
  const resetEdits = () => {
    setRotation(0);
    setZoom(1);
    const initialCropWidth = imageSize.width * 0.8;
    const initialCropHeight = initialCropWidth / (4 / 3); // Enforce 4:3
    const initialLeft = (imageSize.width - initialCropWidth) / 2;
    const initialTop = (imageSize.height - initialCropHeight) / 2;
    setCropRect({
      left: initialLeft,
      top: initialTop,
      width: initialCropWidth,
      height: initialCropHeight,
    });
  };

  // Zoom controls
  const handleZoomIn = () => {
    setZoom((prev) => {
      const newZoom = Math.min(prev + 0.1, 3);
      const factor = newZoom / prev;
      setImageSize((prevSize) => ({
        width: prevSize.width * factor,
        height: prevSize.height * factor,
      }));
      setCropRect((prev) => {
        const centerX = prev.left + prev.width / 2;
        const centerY = prev.top + prev.height / 2;
        const newWidth = prev.width * factor;
        const newHeight = newWidth / (4 / 3); // Enforce 4:3
        return {
          left: centerX - newWidth / 2,
          top: centerY - newHeight / 2,
          width: newWidth,
          height: newHeight,
        };
      });
      return newZoom;
    });
  };

  const handleZoomOut = () => {
    setZoom((prev) => {
      const newZoom = Math.max(prev - 0.1, 0.5);
      const factor = newZoom / prev;
      setImageSize((prevSize) => ({
        width: prevSize.width * factor,
        height: prevSize.height * factor,
      }));
      setCropRect((prev) => {
        const centerX = prev.left + prev.width / 2;
        const centerY = prev.top + prev.height / 2;
        const newWidth = prev.width * factor;
        const newHeight = newWidth / (4 / 3); // Enforce 4:3
        return {
          left: centerX - newWidth / 2,
          top: centerY - newHeight / 2,
          width: newWidth,
          height: newHeight,
        };
      });
      return newZoom;
    });
  };

  // Save image
  const handleSave = async () => {
    try {
      const blob = await createCroppedImage();
      if (!blob) {
        console.error('Could not create cropped image');
        return;
      }
      const fileName = imageUrl instanceof File ? imageUrl.name : 'edited-image.jpg';
      const file = new File([blob], fileName, { type: 'image/jpeg' });
      onSave(file);
    } catch (error) {
      console.error('Error saving image:', error);
    }
  };

  return (
    <Card className="image-editor-card mb-4">
      <Card.Header>
        <h5 className="mb-0">Edit Document</h5>
        <p className="text-muted small mb-0">Drag the handles to crop your document (4:3 ratio)</p>
      </Card.Header>
      <Card.Body className="p-0">
        <div
          ref={imageContainerRef}
          className="position-relative"
          style={{ height: '60vh', width: '100%', backgroundColor: '#0a0a0a' }}
        >
          {imageLoaded ? (
            <>
              <div className="windows-crop-container" style={{ position: 'relative' }}>
                <img
                  ref={imageRef}
                  src={fileUrl}
                  alt="Document to crop"
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
                    maxWidth: '90%',
                    maxHeight: '90%',
                    width: imageSize.width,
                    height: imageSize.height,
                    userSelect: 'none',
                    pointerEvents: 'none',
                  }}
                />
                <div
                  ref={cropFrameRef}
                  className="windows-crop-frame"
                  style={{
                    position: 'absolute',
                    left: `${(containerSize.width - imageSize.width) / 2 + cropRect.left}px`,
                    top: `${(containerSize.height - imageSize.height) / 2 + cropRect.top}px`,
                    width: `${cropRect.width}px`,
                    height: `${cropRect.height}px`,
                    border: '3px dashed white',
                    boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.7), inset 0 0 10px rgba(255, 255, 255, 0.3)',
                    boxSizing: 'border-box',
                    pointerEvents: 'auto',
                    zIndex: 9990,
                  }}
                >
                  {[
                    // Corner handles
                    'nw', 'ne', 'se', 'sw',
                    // Middle edge handles
                    'n', 'e', 's', 'w'
                  ].map((handle) => (
                    <div
                      key={handle}
                      className={`crop-handle ${handle}-handle`}
                      onMouseDown={(e) => handleMouseDown(e, handle)}
                      onTouchStart={(e) => {
                        e.preventDefault();
                        handleMouseDown(e, handle);
                      }}
                      style={{
                        position: 'absolute',
                        width: '24px',
                        height: '24px',
                        background: 'white',
                        border: '2px solid rgba(0, 0, 0, 0.8)',
                        borderRadius: '50%',
                        boxShadow: '0 0 6px rgba(0, 0, 0, 0.9)',
                        cursor: {
                          nw: 'nwse-resize',
                          ne: 'nesw-resize',
                          se: 'nwse-resize',
                          sw: 'nesw-resize',
                          n: 'ns-resize',
                          e: 'ew-resize',
                          s: 'ns-resize',
                          w: 'ew-resize',
                        }[handle],
                        zIndex: 9999,
                        pointerEvents: 'auto',
                        touchAction: 'none',
                        userSelect: 'none',
                        // Corner handle positions
                        ...(handle === 'nw' && { top: '-12px', left: '-12px' }),
                        ...(handle === 'ne' && { top: '-12px', right: '-12px' }),
                        ...(handle === 'se' && { bottom: '-12px', right: '-12px' }),
                        ...(handle === 'sw' && { bottom: '-12px', left: '-12px' }),
                        // Middle edge handle positions
                        ...(handle === 'n' && { top: '-12px', left: '50%', transform: 'translateX(-50%)' }),
                        ...(handle === 'e' && { top: '50%', right: '-12px', transform: 'translateY(-50%)' }),
                        ...(handle === 's' && { bottom: '-12px', left: '50%', transform: 'translateX(-50%)' }),
                        ...(handle === 'w' && { top: '50%', left: '-12px', transform: 'translateY(-50%)' }),
                      }}
                    />
                  ))}
                </div>
              </div>
              <div className="crop-instructions">
                Drag the corner or middle edge handles to resize the crop area (4:3 ratio)
              </div>
            </>
          ) : (
            <div className="d-flex justify-content-center align-items-center h-100">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
            </div>
          )}
        </div>
        <div className="p-3">
          <div className="mt-2 mb-3 text-center position-relative">
            <div className="d-flex justify-content-center align-items-center">
              <p className="text-primary mb-1 fw-bold me-2">Windows-style Cropping (4:3)</p>
              <Button
                variant="link"
                size="sm"
                className="p-0 text-info"
                ref={helpButtonRef}
                onClick={() => setShowTooltip(!showTooltip)}
                aria-label="Cropping help"
              >
                <FaQuestion />
              </Button>
              <Overlay target={helpButtonRef.current} show={showTooltip} placement="top">
                <Tooltip id="crop-help-tooltip" className="p-2">
                  <div className="text-start">
                    <strong>Windows-style cropping (4:3):</strong>
                    <ul className="ps-3 mb-0 mt-1">
                      <li>Corner handles: resize from corners</li>
                      <li>Middle handles: resize from edges</li>
                      <li>The image stays fixed in place</li>
                      <li>Aspect ratio is locked at 4:3</li>
                    </ul>
                  </div>
                </Tooltip>
              </Overlay>
            </div>
            <p className="small text-muted mb-0">
              • Drag the corner or middle edge handles to adjust the crop frame<br />
              • The image remains fixed with a 4:3 aspect ratio
            </p>
          </div>
          <Row className="mb-3">
            <Col xs={12} className="d-flex justify-content-center">
              <ButtonGroup>
                <Button
                  variant="outline-primary"
                  onClick={() => handleRotate(-90)}
                  title="Rotate Left (90°)"
                >
                  <MdRotateLeft /> Rotate Left
                </Button>
                <Button
                  variant="outline-primary"
                  onClick={() => handleRotate(90)}
                  title="Rotate Right (90°)"
                >
                  <MdRotateRight /> Rotate Right
                </Button>
              </ButtonGroup>
            </Col>
          </Row>
          <Row className="mb-4 align-items-center">
            <Col xs={3} sm={2} className="text-center">
              <Button
                variant="outline-secondary"
                onClick={handleZoomOut}
                disabled={zoom <= 0.5}
                className="w-100"
              >
                <FaSearchMinus />
              </Button>
            </Col>
            <Col xs={6} sm={8}>
              <Form.Range
                min={0.5}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => {
                  const newZoom = Number(e.target.value);
                  const factor = newZoom / zoom;
                  setZoom(newZoom);
                  setImageSize((prev) => ({
                    width: prev.width * factor,
                    height: prev.height * factor,
                  }));
                  setCropRect((prev) => {
                    const centerX = prev.left + prev.width / 2;
                    const centerY = prev.top + prev.height / 2;
                    const newWidth = prev.width * factor;
                    const newHeight = newWidth / (4 / 3); // Enforce 4:3
                    return {
                      left: centerX - newWidth / 2,
                      top: centerY - newHeight / 2,
                      width: newWidth,
                      height: newHeight,
                    };
                  });
                }}
              />
            </Col>
            <Col xs={3} sm={2}>
              <Button
                variant="outline-secondary"
                onClick={handleZoomIn}
                disabled={zoom >= 3}
                className="w-100"
              >
                <FaSearchPlus />
              </Button>
            </Col>
          </Row>
          <div className="d-flex justify-content-center mt-4 mb-2">
            <Button variant="outline-secondary" className="me-2" onClick={onCancel}>
              <FaTimes className="me-1" /> Cancel
            </Button>
            <Button variant="outline-warning" className="me-2" onClick={resetEdits}>
              <FaUndo className="me-1" /> Reset
            </Button>
            <Button variant="success" onClick={handleSave}>
              <FaSave className="me-1" /> Apply Changes
            </Button>
          </div>
        </div>
      </Card.Body>
    </Card>
  );
};

export default ImageEditor;