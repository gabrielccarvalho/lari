import * as pdfjsLib from 'pdfjs-dist';

// Configurar o worker do PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

/**
 * Extrai texto de um arquivo PDF preservando melhor a estrutura e formatação
 */
export async function extractTextFromPDF(file) {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  
  let fullText = '';
  
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    
    // Melhor detecção de quebras de linha usando posição X e Y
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
      
      // Detectar quebra de linha: mudança significativa em Y ou X muito à esquerda (novo parágrafo)
      if (lastY !== null) {
        const yDiff = Math.abs(y - lastY);
        const xDiff = lastX !== null ? Math.abs(x - lastX) : 0;
        
        // Quebra de linha se:
        // 1. Mudança significativa em Y (mais de 3 pixels)
        // 2. X voltou para muito à esquerda (novo parágrafo/questão)
        if (yDiff > 3 || (lastX !== null && x < lastX - 50)) {
          // Se a última palavra não terminou com espaço, adicionar espaço antes da quebra
          if (!pageText.endsWith(' ') && !pageText.endsWith('\n')) {
            pageText += ' ';
          }
          pageText += '\n';
        } else if (xDiff > 5 && !str.startsWith(' ')) {
          // Espaçamento horizontal significativo - adicionar espaço
          pageText += ' ';
        }
      }
      
      pageText += str;
      lastY = y;
      lastX = x;
    }
    
    // Limpar espaços múltiplos e normalizar quebras de linha
    pageText = pageText
      .replace(/\s+/g, ' ') // Múltiplos espaços em um
      .replace(/\n\s+/g, '\n') // Espaços após quebras de linha
      .replace(/\s+\n/g, '\n') // Espaços antes de quebras de linha
      .replace(/\n{3,}/g, '\n\n') // Múltiplas quebras de linha em no máximo 2
      .trim();
    
    fullText += pageText + '\n\n';
  }
  
  // Limpeza final do texto completo
  fullText = fullText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  
  return fullText;
}

/**
 * Extrai alternativas de um texto
 */
function extractOptions(text) {
  const options = [];
  
  // Múltiplos padrões para alternativas
  const patterns = [
    // Padrão: A) texto B) texto
    /([A-E])[\)\.]\s*([^\n]+?)(?=\s*[A-E][\)\.]|$)/gi,
    // Padrão: (A) texto (B) texto
    /\(([A-E])\)\s*([^\n]+?)(?=\s*\([A-E]\)|$)/gi,
    // Padrão: a) texto b) texto
    /([a-e])[\)\.]\s*([^\n]+?)(?=\s*[a-e][\)\.]|$)/gi,
    // Padrão: a- texto b- texto
    /([a-e])[-–]\s*([^\n]+?)(?=\s*[a-e][-–]|$)/gi,
    // Padrão: A- texto B- texto
    /([A-E])[-–]\s*([^\n]+?)(?=\s*[A-E][-–]|$)/gi,
  ];
  
  for (const pattern of patterns) {
    const matches = [...text.matchAll(pattern)];
    if (matches.length >= 2 && matches.length <= 5) {
      // Verificar se as letras são sequenciais
      const letters = matches.map(m => m[1].toUpperCase());
      const isSequential = letters.every((letter, idx) => 
        idx === 0 || letter.charCodeAt(0) === letters[idx - 1].charCodeAt(0) + 1
      );
      
      if (isSequential && letters[0] === 'A') {
        matches.forEach(match => {
          const optionText = match[2].trim();
          if (optionText.length > 3) {
            options.push(optionText);
          }
        });
        if (options.length >= 2) break;
      }
    }
  }
  
  return options;
}

/**
 * Extrai resposta/gabarito do texto
 */
function extractAnswer(text, questionIndex) {
  // Padrões para encontrar gabarito
  const answerPatterns = [
    /(?:GABARITO|RESPOSTA|ALTERNATIVA|LETRA|CORRETA)[\s:]*([A-E])/gi,
    /(?:Questão\s+\d+[:\s]+)([A-E])/gi,
    /(?:Q\d+[:\s]+)([A-E])/gi,
  ];
  
  for (const pattern of answerPatterns) {
    const matches = [...text.matchAll(pattern)];
    if (matches.length > questionIndex) {
      return matches[questionIndex][1].toUpperCase();
    }
    // Se houver apenas uma resposta, usar para todas
    if (matches.length === 1) {
      return matches[0][1].toUpperCase();
    }
  }
  
  return null;
}

/**
 * Remove alternativas do texto da questão
 */
function cleanQuestionText(text, options) {
  let cleaned = text;
  
  // Remove alternativas do texto
  options.forEach((opt, idx) => {
    const letter = String.fromCharCode(65 + idx);
    const patterns = [
      new RegExp(`\\s*[${letter}][\\)\\.]\\s*${opt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'gi'),
      new RegExp(`\\s*\\([${letter}]\\)\\s*${opt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'gi'),
      new RegExp(`\\s*[${letter}][-–]\\s*${opt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'gi'),
    ];
    
    patterns.forEach(pattern => {
      cleaned = cleaned.replace(pattern, '');
    });
  });
  
  // Remove linhas vazias e espaços extras
  cleaned = cleaned.replace(/\n\s*\n/g, '\n').trim();
  cleaned = cleaned.replace(/\s+/g, ' ');
  
  return cleaned;
}

/**
 * Processa o texto e identifica questões
 */
export function parseQuestions(text, defaults) {
  const questions = [];
  
  // Normalizar quebras de linha
  text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  
  // Padrões para identificar início de questões
  const questionPatterns = [
    // Questão 1, Questão 01, Q1, Q01
    /(?:Questão\s+|Q\s*)(\d+)[\.\)\s:]+(.+?)(?=(?:Questão\s+|Q\s*)\d+[\.\)\s:]|$)/gis,
    // 1. texto, 01) texto, 1) texto
    /(?:^|\n)\s*(\d+)[\.\)]\s+(.+?)(?=(?:^|\n)\s*\d+[\.\)]\s+|$)/gis,
    // 1 - texto, 01 - texto
    /(?:^|\n)\s*(\d+)\s*[-–]\s+(.+?)(?=(?:^|\n)\s*\d+\s*[-–]\s+|$)/gis,
  ];
  
  let allMatches = [];
  
  for (const pattern of questionPatterns) {
    const matches = [...text.matchAll(pattern)];
    if (matches.length > 0) {
      allMatches = matches;
      break;
    }
  }
  
  // Se não encontrou com padrões, tenta dividir por blocos grandes
  if (allMatches.length === 0) {
    // Divide por múltiplas quebras de linha
    const blocks = text.split(/\n\s*\n\s*\n/).filter(b => b.trim().length > 50);
    
    blocks.forEach((block, idx) => {
      const trimmed = block.trim();
      if (trimmed) {
        const options = extractOptions(trimmed);
        const cleanText = cleanQuestionText(trimmed, options);
        
        if (cleanText.length > 20) {
          const extractedAnswer = extractAnswer(text, idx);
          questions.push({
            id: Date.now() + idx,
            text: cleanText,
            subject: defaults.subject,
            year: defaults.year,
            difficulty: null,
            options: options,
            correctAnswer: extractedAnswer ? extractedAnswer.toUpperCase() : null,
            source: defaults.source || null,
            explanation: null,
          });
        }
      }
    });
  } else {
    // Processa questões encontradas
    allMatches.forEach((match, idx) => {
      const questionText = match[2] || match[3] || match[0];
      const fullText = questionText.trim();
      
      if (fullText.length < 20) return;
      
      // Extrair alternativas
      const options = extractOptions(fullText);
      
      // Limpar texto da questão
      const cleanText = cleanQuestionText(fullText, options);
      
      if (cleanText.length < 10) return;
      
      const extractedAnswer = extractAnswer(text, idx);
      questions.push({
        id: Date.now() + idx,
        text: cleanText,
        subject: defaults.subject,
        year: defaults.year,
        difficulty: null,
        options: options,
        correctAnswer: extractedAnswer ? extractedAnswer.toUpperCase() : null,
        source: defaults.source || null,
        explanation: null,
      });
    });
  }
  
  // Se ainda não encontrou questões, tenta método mais agressivo
  if (questions.length === 0) {
    const lines = text.split('\n').filter(l => l.trim().length > 0);
    let currentQuestion = { text: '', options: [] };
    let inQuestion = false;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // Detecta início de questão
      if (/^\d+[\.\)\s]/.test(line) || /^Questão\s+\d+/i.test(line) || /^Q\s*\d+/i.test(line)) {
        if (inQuestion && currentQuestion.text.length > 20) {
          const options = extractOptions(currentQuestion.text);
          const cleanText = cleanQuestionText(currentQuestion.text, options);
          if (cleanText.length > 10) {
            questions.push({
              id: Date.now() + questions.length,
              text: cleanText,
              subject: defaults.subject,
              year: defaults.year,
              difficulty: null,
              options: options,
              correctAnswer: null,
              source: defaults.source || null,
              explanation: null,
            });
          }
        }
        currentQuestion = { text: line, options: [] };
        inQuestion = true;
      } else if (inQuestion) {
        // Detecta alternativa
        if (/^[A-Ea-e][\)\.\s-]/.test(line) || /^\([A-Ea-e]\)/.test(line)) {
          const optionText = line.replace(/^[A-Ea-e][\)\.\s-]+/, '').replace(/^\([A-Ea-e]\)\s*/, '').trim();
          if (optionText.length > 0) {
            currentQuestion.options.push(optionText);
          }
        } else {
          currentQuestion.text += ' ' + line;
        }
      }
    }
    
    // Adiciona última questão
    if (inQuestion && currentQuestion.text.length > 20) {
      const options = extractOptions(currentQuestion.text);
      const cleanText = cleanQuestionText(currentQuestion.text, options);
      if (cleanText.length > 10) {
        questions.push({
          id: Date.now() + questions.length,
          text: cleanText,
          subject: defaults.subject,
          year: defaults.year,
          difficulty: null,
          options: options,
          correctAnswer: null,
          source: defaults.source || null,
          explanation: null,
        });
      }
    }
  }
  
  return questions;
}

/**
 * Função principal para extrair questões de um PDF usando IA
 */
export async function extractQuestionsFromPDF(file, defaults) {
  try {
    console.log('Iniciando extração de PDF...');
    const text = await extractTextFromPDF(file);
    console.log('Texto extraído, tamanho:', text.length);
    
    // Tentar usar IA primeiro
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
      const response = await fetch(`${API_BASE_URL}/api/extract-questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, defaults }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.questions && data.questions.length > 0) {
          console.log(`✅ ${data.questions.length} questão(ões) extraída(s) com IA`);
          return data.questions;
        } else {
          console.log('ℹ️ IA não retornou questões, usando fallback manual');
        }
      } else {
        const errorData = await response.json().catch(() => ({ error: 'Erro desconhecido' }));
        console.warn('⚠️ Erro ao usar IA, usando fallback:', errorData.error || 'Erro na requisição');
      }
    } catch (aiError) {
      console.warn('⚠️ Erro ao usar IA, usando fallback manual:', aiError.message);
    }

    // Fallback para método manual
    console.log('Usando método manual de extração...');
    const questions = parseQuestions(text, defaults);
    console.log('Questões encontradas:', questions.length);
    
    return questions;
  } catch (error) {
    console.error('Erro ao processar PDF:', error);
    throw error;
  }
}
