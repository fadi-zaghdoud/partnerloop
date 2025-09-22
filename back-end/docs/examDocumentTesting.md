# Exam Document Formatter Testing Guide

This document provides instructions for testing the new exam document formatter functionality in the PartnerLoop application.

## Overview

The exam document formatter is designed to convert scanned exam images into professional, computer-generated looking exam documents. Unlike regular scanning that just enhances the existing document, this formatter:

1. Extracts text using advanced OCR techniques
2. Analyzes document structure to identify questions, options, and metadata
3. Creates a clean, professionally formatted exam document from scratch
4. Maintains proper numbering, indentation, and formatting for a perfect digital look
5. Offers multiple design themes for professional formatting

## Testing Steps

1. **Preparation**:
   - Gather sample exam documents in various formats (printed exams, handwritten questions, etc.)
   - Take photos or scan these documents with different quality levels

2. **Access the API**:
   - Use the new endpoint: `POST /api/v1/pdf/create-exam-document`
   - Required authentication: User must be logged in
   - Request format: multipart/form-data

3. **API Parameters**:
   - `images`: The exam document images (required, multiple files allowed)
   - `title`: Optional title for the generated PDF file
   - `examTitle`: Optional title to display in the exam header
   - `theme`: Optional design theme ('modern' or 'classic')

4. **Testing Scenarios**:

   a. **Basic Multiple Choice Exam**:
      - Upload a standard multiple choice exam with questions and options
      - Verify the formatter creates a clean, professional looking document
      - Check that questions and options are properly formatted with consistent styling
      - Compare against the original to verify the content is preserved but layout is improved

   b. **Complex Exam with Sections**:
      - Upload an exam with multiple sections, headers, and subheadings
      - Verify the structure is maintained in the output

   c. **Exam with Metadata**:
      - Upload an exam with course name, date, instructor information
      - Verify this information appears in the header section

   d. **Poor Quality Scan**:
      - Upload a low-quality or skewed scan of an exam
      - Test if the formatter can still produce readable output

5. **Expected Results**:
   - The API should return a success response with document details
   - The generated PDF should look professionally formatted
   - Text should be properly aligned and structured
   - Questions should be clearly numbered
   - Multiple choice options should be properly indented

## Example API Request

```bash
curl -X POST http://localhost:3001/api/v1/pdf/create-exam-document \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "title=Math Midterm Exam" \
  -F "examTitle=MATHEMATICS 101: MIDTERM EXAMINATION" \
  -F "theme=modern" \
  -F "images=@exam_page1.jpg" \
  -F "images=@exam_page2.jpg"
```

You can also use the 'classic' theme for a more traditional look:

```bash
curl -X POST http://localhost:3001/api/v1/pdf/create-exam-document \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "title=Math Midterm Exam" \
  -F "examTitle=MATHEMATICS 101: MIDTERM EXAMINATION" \
  -F "theme=classic" \
  -F "images=@exam_page1.jpg" \
  -F "images=@exam_page2.jpg"
```

## Example API Response

```json
{
  "success": true,
  "message": "Professional exam document created successfully",
  "document": {
    "originalName": "math-midterm-exam-1753872042050-989061746.pdf",
    "filename": "math-midterm-exam-1753872042050-989061746.pdf",
    "url": "https://res.cloudinary.com/your-cloud-name/project-documents/math-midterm-exam-1753872042050-989061746.pdf",
    "size": 153024,
    "mimeType": "application/pdf",
    "documentType": "Exam Document",
    "cloudinaryId": "project-documents/math-midterm-exam-1753872042050-989061746",
    "description": "Exam document created from images: Math Midterm Exam"
  }
}
```

## Important Comparison Notes

Unlike regular document scanning, this formatter is designed to completely transform exam documents:

| Feature | Regular Scanner (like in the image) | Our Exam Formatter |
|---------|-------------------------------------|-------------------|
| Layout | Preserves original scan layout | Creates clean, professional layout |
| Background | Shows original paper/scan artifacts | Pure white background |
| Text | Original fonts from scan | Professional, consistent typography |
| Structure | Keeps original structure | Reorganizes into proper exam format |
| Elements | Keeps original checkboxes, tables | Recreates with perfect digital elements |

## Feedback Collection

When testing, please document:
1. What worked well with the digital transformation
2. Any content extraction issues encountered
3. Types of exam documents that were handled best/worst
4. Comparison with the original scan vs. the transformed document
5. Suggestions for improvements to the transformation process

This information will help refine the exam document formatter for future updates.
