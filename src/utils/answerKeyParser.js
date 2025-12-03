import * as pdfjsLib from 'pdfjs-dist';
import mammoth from 'mammoth';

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
    
    // Melhor detecção de quebras de linha
    let lastY = null;
    let lastX = null;
    let pageText = '';
    const items = textContent.items;
    
    for (let j = 0; j < items.length; j++) {
      const item = items[j];
      const transform = item.transform;
      const x = transform[4];
      const y = transform[5];
      const str = item.str;
      
      if (lastY !== null) {
        const yDiff = Math.abs(y - lastY);
        const xDiff = lastX !== null ? Math.abs(x - lastX) : 0;
        
        if (yDiff > 3 || (lastX !== null && x < lastX - 50)) {
          if (!pageText.endsWith(' ') && !pageText.endsWith('\n')) {
            pageText += ' ';
          }
          pageText += '\n';
        } else if (xDiff > 5 && !str.startsWith(' ')) {
          pageText += ' ';
        }
      }
      
      pageText += str;
      lastY = y;
      lastX = x;
    }
    
    // Limpar e normalizar
    pageText = pageText
      .replace(/\s+/g, ' ')
      .replace(/\n\s+/g, '\n')
      .replace(/\s+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    
    fullText += pageText + '\n\n';
  }
  
  // Limpeza final
  fullText = fullText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  
  return fullText;
}

/**
 * Extrai texto de um arquivo DOCX
 */
async function extractTextFromDOCX(file) {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ 
    arrayBuffer,
    includeDefaultStyleMap: true,
    includeEmbeddedStyleMap: true,
  });
  
  let text = result.value;
  
  // Melhorar limpeza e normalização
  text = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u00A0/g, ' ')
    .replace(/\u200B/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s+/g, '\n')
    .replace(/\s+\n/g, '\n')
    .trim();
  
  return text;
}

/**
 * Extrai gabarito de um texto
 * Retorna um objeto com { numeroQuestao: resposta }
 */
export function parseAnswerKey(text) {
  const answerKey = {};
  
  // Normalizar quebras de linha
  text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  
  // Padrões para encontrar gabarito
  const patterns = [
    // Padrão: Questão 1: A, Questão 2: B, etc.
    /(?:Questão|Q|Questao)\s*(\d+)[:\s]+([A-E])/gi,
    // Padrão: 1) A, 2) B, etc.
    /(\d+)[\)\.]\s*([A-E])/g,
    // Padrão: 1 - A, 2 - B, etc.
    /(\d+)\s*[-–]\s*([A-E])/g,
    // Padrão: GABARITO: 1-A 2-B 3-C...
    /(?:GABARITO|RESPOSTA)[:\s]+(.+)/i,
    // Padrão: Sequência de letras (A B C D E...)
    /^([A-E]\s*)+$/gm,
  ];
  
  for (const pattern of patterns) {
    const matches = [...text.matchAll(pattern)];
    
    if (matches.length > 0) {
      // Se for padrão de gabarito sequencial
      if (pattern.source.includes('GABARITO|RESPOSTA')) {
        const gabaritoText = matches[0][1];
        // Extrair pares número-letra
        const pairs = gabaritoText.match(/(\d+)[\s\-–]+([A-E])/gi);
        if (pairs) {
          pairs.forEach(pair => {
            const match = pair.match(/(\d+)[\s\-–]+([A-E])/i);
            if (match) {
              const num = parseInt(match[1]);
              const answer = match[2].toUpperCase();
              answerKey[num] = answer;
            }
          });
        }
      } else {
        // Padrão normal: número e letra
        matches.forEach(match => {
          const num = parseInt(match[1]);
          const answer = match[2].toUpperCase();
          if (num && /^[A-E]$/.test(answer)) {
            answerKey[num] = answer;
          }
        });
      }
      
      if (Object.keys(answerKey).length > 0) {
        break;
      }
    }
  }
  
  // Se não encontrou com padrões, tenta sequência simples de letras
  if (Object.keys(answerKey).length === 0) {
    const lines = text.split('\n').filter(l => l.trim().length > 0);
    lines.forEach((line, idx) => {
      const trimmed = line.trim().toUpperCase();
      // Se a linha contém apenas uma letra A-E
      if (/^[A-E]$/.test(trimmed)) {
        answerKey[idx + 1] = trimmed;
      }
    });
  }
  
  return answerKey;
}

/**
 * Extrai gabarito de um arquivo (PDF ou DOCX)
 */
export async function extractAnswerKeyFromFile(file) {
  try {
    let text = '';
    
    if (file.type === 'application/pdf') {
      text = await extractTextFromPDF(file);
    } else if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
               file.name.toLowerCase().endsWith('.docx')) {
      text = await extractTextFromDOCX(file);
    } else {
      throw new Error('Formato de arquivo não suportado. Use PDF ou DOCX.');
    }
    
    const answerKey = parseAnswerKey(text);
    console.log('Gabarito extraído:', answerKey);
    
    return answerKey;
  } catch (error) {
    console.error('Erro ao extrair gabarito:', error);
    throw error;
  }
}

/**
 * Associa respostas do gabarito às questões
 */
export function applyAnswerKey(questions, answerKey) {
  return questions.map((question, index) => {
    const questionNumber = index + 1;
    const answer = answerKey[questionNumber];
    
    if (answer && /^[A-E]$/.test(answer)) {
      return {
        ...question,
        correctAnswer: answer.toUpperCase(),
      };
    }
    
    return question;
  });
}

