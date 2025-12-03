import mammoth from 'mammoth';

/**
 * Extrai texto de um buffer DOCX usando mammoth
 * @param {Buffer} buffer - Buffer do arquivo DOCX
 * @returns {Promise<string>} Texto extraído do DOCX
 */
export async function extractDocxText(buffer) {
  try {
    // mammoth aceita buffer diretamente
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  } catch (error) {
    throw new Error(`Erro ao extrair texto do DOCX: ${error.message}`);
  }
}

