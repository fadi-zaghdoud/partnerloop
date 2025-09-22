const fs = require('fs');
const axios = require('axios');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const xlsx = require('xlsx');

// Text extraction helper function (PDF + Word + Excel support)
async function extractText(filePath, mimetype) {
  if (mimetype === 'application/pdf') {
    const dataBuffer = fs.readFileSync(filePath);
    const pdfData = await pdfParse(dataBuffer);
    return pdfData.text;
  } else if (
    mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mimetype === 'application/msword'
  ) {
    const dataBuffer = fs.readFileSync(filePath);
    const result = await mammoth.extractRawText({ buffer: dataBuffer });
    return result.value;
  } else if (
    mimetype === 'application/vnd.ms-excel' ||
    mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ) {
    const workbook = xlsx.readFile(filePath);
    let text = '';
    workbook.SheetNames.forEach(sheet => {
      const worksheet = workbook.Sheets[sheet];
      const sheetData = xlsx.utils.sheet_to_csv(worksheet);
      text += `Sheet: ${sheet}\n${sheetData}\n\n`;
    });
    return text;
  } else {
    return ''; // Unsupported file type for text extraction
  }
}

// Extract text from Cloudinary URL
async function extractTextFromUrl(fileUrl, mimetype) {
  try {
    // Download file from Cloudinary
    const response = await axios.get(fileUrl, { responseType: 'arraybuffer' });
    const buffer = Buffer.from(response.data);

    if (mimetype === 'application/pdf') {
      const pdfData = await pdfParse(buffer);
      return pdfData.text;
    } else if (
      mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mimetype === 'application/msword'
    ) {
      const result = await mammoth.extractRawText({ buffer });
      return result.value;
    } else if (
      mimetype === 'application/vnd.ms-excel' ||
      mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ) {
      // For Excel files from URLs, we need to write to a temp file first
      const tempFile = `./temp/temp_${Date.now()}.xlsx`;
      fs.writeFileSync(tempFile, buffer);
      
      const workbook = xlsx.readFile(tempFile);
      let text = '';
      workbook.SheetNames.forEach(sheet => {
        const worksheet = workbook.Sheets[sheet];
        const sheetData = xlsx.utils.sheet_to_csv(worksheet);
        text += `Sheet: ${sheet}\n${sheetData}\n\n`;
      });
      
      // Clean up temp file
      fs.unlinkSync(tempFile);
      return text;
    } else if (mimetype === 'text/csv') {
      // For CSV files, just convert buffer to string
      return buffer.toString('utf8');
    } else {
      return ''; // Unsupported file type for text extraction
    }
  } catch (error) {
    console.error('Error extracting text from URL:', error);
    throw error;
  }
}

module.exports = { extractText, extractTextFromUrl };