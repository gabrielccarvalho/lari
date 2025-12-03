import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');

/**
 * Extrai texto de um buffer PDF usando pdf-parse
 * @param {Buffer} buffer - Buffer do arquivo PDF
 * @returns {Promise<string>} Texto extraído do PDF
 */
export async function extractPdfText(buffer) {
  try {
    const data = await pdfParse(buffer);
    return data.text;
  } catch (error) {
    throw new Error(`Erro ao extrair texto do PDF: ${error.message}`);
  }
}

