import * as pdfjsLib from 'pdfjs-dist';

// Configurar o worker do PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

/**
 * Extrai texto de um arquivo PDF
 */
async function extractTextFromPDF(file) {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  
  let fullText = '';
  
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items.map(item => item.str).join(' ');
    fullText += pageText + '\n';
  }
  
  return fullText;
}

/**
 * Processa o texto extraído e identifica questões
 */
function parseQuestions(text, defaults) {
  const questions = [];
  
  // Regex para identificar questões numeradas (ex: "1.", "01)", "Questão 1", etc)
  const questionPattern = /(?:^|\n)\s*(?:Questão\s+)?(\d+)[.)\s]+(.+?)(?=(?:^|\n)\s*(?:Questão\s+)?\d+[.)\s]+|\n\s*$)/gis;
  
  const matches = [...text.matchAll(questionPattern)];
  
  if (matches.length === 0) {
    // Se não encontrar padrão de questões, tenta dividir por parágrafos
    const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 50);
    
    paragraphs.forEach((para, idx) => {
      const trimmed = para.trim();
      if (trimmed) {
        questions.push({
          id: Date.now() + idx,
          text: trimmed,
          subject: defaults.subject,
          year: defaults.year,
          difficulty: null,
          options: extractOptions(trimmed),
          answer: null,
        });
      }
    });
  } else {
    // Processa questões identificadas pelo padrão
    matches.forEach((match, idx) => {
      const questionText = match[2].trim();
      
      if (questionText.length > 20) { // Filtro para evitar matches muito curtos
        questions.push({
          id: Date.now() + idx,
          text: questionText,
          subject: defaults.subject,
          year: defaults.year,
          difficulty: null,
          options: extractOptions(questionText),
          answer: null,
        });
      }
    });
  }
  
  return questions;
}

/**
 * Tenta extrair alternativas da questão
 */
function extractOptions(text) {
  const options = [];
  
  // Padrões comuns: a), A), (a), (A), a-, A-
  const optionPattern = /(?:^|\n)\s*[(\[]?([a-eA-E])[)\].\-:]\s*(.+?)(?=(?:^|\n)\s*[(\[]?[a-eA-E][)\].\-:]|\n\s*$)/g;
  
  const matches = [...text.matchAll(optionPattern)];
  
  if (matches.length >= 2 && matches.length <= 5) {
    matches.forEach(match => {
      const optionText = match[2].trim();
      if (optionText) {
        options.push(optionText);
      }
    });
  }
  
  return options;
}

/**
 * Função principal para extrair questões de um PDF
 */
export async function extractQuestionsFromPDF(file, defaults) {
  try {
    const text = await extractTextFromPDF(file);
    const questions = parseQuestions(text, defaults);
    return questions;
  } catch (error) {
    console.error('Erro ao processar PDF:', error);
    throw error;
  }
}

