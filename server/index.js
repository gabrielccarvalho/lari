import { openai } from '@ai-sdk/openai';
import { PrismaClient } from '@prisma/client';
import { generateObject, generateText } from 'ai';
import cors from 'cors';
import express from 'express';
import { z } from 'zod';

const app = express();
const prisma = new PrismaClient();

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;

// ==================== QUESTIONS ====================

// GET /api/questions - Listar todas as questões
app.get('/api/questions', async (req, res) => {
  try {
    const questions = await prisma.question.findMany({
      orderBy: { createdAt: 'desc' },
    });
    res.json(questions);
  } catch (error) {
    console.error('Error fetching questions:', error);
    res.status(500).json({ error: 'Failed to fetch questions' });
  }
});

// POST /api/questions - Criar nova questão
app.post('/api/questions', async (req, res) => {
  try {
    const data = { ...req.body };
    // Garantir que campos opcionais sejam null se vazios
    if (!data.subject || data.subject.trim() === '') data.subject = null;
    if (!data.year || isNaN(data.year)) data.year = null;
    if (!data.source || data.source.trim() === '') data.source = null;
    if (!data.explanation || data.explanation.trim() === '') data.explanation = null;
    // Remover campos que não existem no schema
    delete data.id;
    delete data.answer; // Se vier 'answer', já foi convertido para 'correctAnswer' no frontend
    
    const question = await prisma.question.create({
      data,
    });
    res.json(question);
  } catch (error) {
    console.error('Error creating question:', error);
    res.status(500).json({ error: 'Failed to create question', details: error.message });
  }
});

/**
 * Remove bytes nulos e caracteres inválidos de uma string
 * PostgreSQL não aceita bytes nulos (0x00) em campos UTF-8
 */
function cleanStringForPostgres(str) {
  if (!str || typeof str !== 'string') {
    return str;
  }
  
  // Remover bytes nulos (0x00) que causam erro no PostgreSQL
  let cleaned = str.replace(/\0/g, '').replace(/\u0000/g, '');
  
  // Remover outros caracteres de controle problemáticos (exceto quebras de linha e tabs)
  cleaned = cleaned.replace(/[\x01-\x08\x0B-\x0C\x0E-\x1F\x7F-\x9F]/g, '');
  
  // Remover caracteres de substituição Unicode
  cleaned = cleaned.replace(/\uFFFD/g, '');
  
  // Limpeza adicional: manter apenas caracteres seguros
  cleaned = cleaned
    .split('')
    .filter(char => {
      const code = char.charCodeAt(0);
      // Manter: tab (9), newline (10), carriage return (13), espaços e caracteres imprimíveis
      return code === 9 || code === 10 || code === 13 || (code >= 32 && code <= 126) || code >= 160;
    })
    .join('');
  
  // Normalizar espaços múltiplos
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  
  return cleaned;
}

/**
 * Extrai alternativas de um texto usando regex
 */
function extractOptionsFromRawText(text) {
  console.log(`🔍 extractOptionsFromRawText chamada com texto: "${text}"`);
  
  if (!text || typeof text !== 'string') {
    console.log(`❌ Texto inválido`);
    return [];
  }
  
  // Padrão 1: a) texto b) texto c) texto (letras minúsculas - formato mais comum)
  const lowercasePattern = /([a-e])\)\s*([^)]+?)(?=\s*[a-e]\)|$)/g;
  let matches = [];
  let match;
  
  while ((match = lowercasePattern.exec(text)) !== null) {
    matches.push({
      letter: match[1].toUpperCase(),
      text: match[2].trim()
    });
  }
  
  console.log(`🔍 Padrão minúsculo - Matches: ${matches.length}`);
  
  // Se não encontrou com minúsculas, tentar maiúsculas
  if (matches.length === 0) {
    const uppercasePattern = /([A-E])\)\s*([^)]+?)(?=\s*[A-E]\)|$)/g;
    
    while ((match = uppercasePattern.exec(text)) !== null) {
      matches.push({
        letter: match[1],
        text: match[2].trim()
      });
    }
    
    console.log(`🔍 Padrão maiúsculo - Matches: ${matches.length}`);
  }
  
  console.log(`🔍 Matches encontrados: ${matches.length}`);
  matches.forEach((m, idx) => {
    console.log(`  ${idx + 1}. ${m.letter}) "${m.text}"`);
  });
  
  if (matches.length >= 2) {
    // Verificar se começa com A e é sequencial
    const letters = matches.map(m => m.letter);
    const isSequential = letters.every((letter, idx) => 
      idx === 0 || letter.charCodeAt(0) === letters[idx - 1].charCodeAt(0) + 1
    );
    
    console.log(`🔤 Letras: ${letters.join(', ')}, Sequencial: ${isSequential}, Começa com A: ${letters[0] === 'A'}`);
    
    if (letters[0] === 'A' && isSequential) {
      const options = matches.map(m => m.text).filter(opt => opt.length > 0);
      console.log(`✅ Opções extraídas: ${options.length}`);
      return options;
    }
  }
  
  console.log(`❌ Nenhum padrão válido encontrado`);
  return [];
}

/**
 * Escapa caracteres especiais para uso em regex
 */
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Valida e normaliza uma questão individual
 */
function validateAndCleanQuestion(q, index) {
  try {
    // Garantir que text existe e não está vazio
    if (!q.text || typeof q.text !== 'string' || q.text.trim().length === 0) {
      throw new Error(`Questão ${index + 1}: Campo 'text' é obrigatório e não pode estar vazio`);
    }
    
    // Limpar bytes nulos e caracteres inválidos
    let text = cleanStringForPostgres(q.text).trim();
    
    // Truncar texto se for muito grande (limite de 65535 caracteres para TEXT no PostgreSQL)
    const MAX_TEXT_LENGTH = 50000; // Deixar margem de segurança
    if (text.length > MAX_TEXT_LENGTH) {
      console.warn(`⚠️ Questão ${index + 1}: Texto muito longo (${text.length} chars), truncando para ${MAX_TEXT_LENGTH} chars`);
      text = text.substring(0, MAX_TEXT_LENGTH);
    }
    
    // Garantir que options seja um array válido (pode estar vazio)
    let options = [];
    if (q.options !== undefined && q.options !== null) {
      if (Array.isArray(q.options)) {
        options = q.options
          .filter(opt => 
            opt !== null && 
            opt !== undefined && 
            typeof opt === 'string' && 
            opt.trim().length > 0
          )
          .map(opt => {
            // Limpar bytes nulos e caracteres inválidos
            let optText = cleanStringForPostgres(opt).trim();
            // Truncar opções muito longas
            if (optText.length > 1000) {
              console.warn(`⚠️ Questão ${index + 1}: Opção muito longa, truncando`);
              optText = optText.substring(0, 1000);
            }
            return optText;
          });
      } else {
        console.warn(`⚠️ Questão ${index + 1}: 'options' não é array (tipo: ${typeof q.options}), criando array vazio`);
        options = [];
      }
    }
    
    // Garantir que correctAnswer seja uma string válida (A-E) ou null
    let correctAnswer = q.correctAnswer || q.answer || null;
    if (correctAnswer) {
      correctAnswer = String(correctAnswer).trim().toUpperCase();
      // Validar se é uma letra válida (A-E)
      if (!/^[A-E]$/.test(correctAnswer)) {
        console.warn(`⚠️ Questão ${index + 1}: Resposta inválida "${correctAnswer}", definindo como null`);
        correctAnswer = null;
      }
    }
    
    // Se há correctAnswer mas não há options, tentar extrair options do texto
    if (correctAnswer && options.length === 0 && text) {
      console.warn(`⚠️ Questão ${index + 1}: Tem correctAnswer "${correctAnswer}" mas não tem alternativas. Tentando extrair do texto...`);
      
      // Tentar extrair alternativas do texto usando regex
      const optionPatterns = [
        // Padrão: A) texto B) texto C) texto
        /([A-E])\)\s*([^A-E\n]+?)(?=\s*[A-E]\)|$)/gi,
        // Padrão: A. texto B. texto C. texto  
        /([A-E])\.\s*([^A-E\n]+?)(?=\s*[A-E]\.|$)/gi,
        // Padrão: (A) texto (B) texto (C) texto
        /\(([A-E])\)\s*([^(]+?)(?=\s*\([A-E]\)|$)/gi,
        // Padrão: A - texto B - texto C - texto
        /([A-E])\s*-\s*([^A-E\n]+?)(?=\s*[A-E]\s*-|$)/gi
      ];
      
      let extractedOptions = [];
      for (const pattern of optionPatterns) {
        const matches = [...text.matchAll(pattern)];
        if (matches.length >= 2) {
          extractedOptions = matches.map(match => match[2].trim());
          console.log(`✅ Questão ${index + 1}: Extraídas ${extractedOptions.length} alternativas do texto`);
          break;
        }
      }
      
      // Se ainda não encontrou, tentar padrão mais simples (frases separadas por ponto)
      if (extractedOptions.length === 0) {
        const sentences = text.split(/\.\s+/).filter(s => s.trim().length > 10 && s.trim().length < 200);
        if (sentences.length >= 3) {
          extractedOptions = sentences.slice(-5).map(s => s.trim().replace(/\.$/, ''));
          console.log(`✅ Questão ${index + 1}: Extraídas ${extractedOptions.length} alternativas por frases`);
        }
      }
      
      if (extractedOptions.length > 0) {
        options = extractedOptions;
        // Remover as alternativas do texto principal
        let cleanText = text;
        for (const pattern of optionPatterns) {
          cleanText = cleanText.replace(pattern, '').trim();
        }
        if (cleanText.length > text.length * 0.3) { // Se sobrou pelo menos 30% do texto original
          text = cleanText;
        }
      } else {
        console.warn(`⚠️ Questão ${index + 1}: Não foi possível extrair alternativas. Removendo correctAnswer.`);
        correctAnswer = null;
      }
    }
    
    // Normalizar campos opcionais (limpar bytes nulos de todos os campos de texto)
    const cleaned = {
      text: text,
      options: options, // Pode ser array vazio
      correctAnswer: correctAnswer || null,
      explanation: (q.explanation && typeof q.explanation === 'string' && q.explanation.trim() !== '') 
        ? cleanStringForPostgres(q.explanation).trim().substring(0, 10000) // Truncar explicação se muito longa
        : null,
      subject: (q.subject && typeof q.subject === 'string' && q.subject.trim() !== '') 
        ? cleanStringForPostgres(q.subject).trim().substring(0, 255) 
        : null,
      year: (q.year !== undefined && q.year !== null && !isNaN(q.year)) 
        ? parseInt(q.year) 
        : null,
      source: (q.source && typeof q.source === 'string' && q.source.trim() !== '') 
        ? cleanStringForPostgres(q.source).trim().substring(0, 255) 
        : null,
      difficulty: (q.difficulty && typeof q.difficulty === 'string' && q.difficulty.trim() !== '') 
        ? cleanStringForPostgres(q.difficulty).trim() 
        : null,
      attempts: (q.attempts !== undefined && q.attempts !== null && !isNaN(q.attempts)) 
        ? Math.max(0, parseInt(q.attempts)) 
        : 0,
      correct: (q.correct !== undefined && q.correct !== null && !isNaN(q.correct)) 
        ? Math.max(0, parseInt(q.correct)) 
        : 0,
      lastAttemptCorrect: (q.lastAttemptCorrect !== undefined && q.lastAttemptCorrect !== null) 
        ? Boolean(q.lastAttemptCorrect) 
        : null,
    };
    
    return cleaned;
  } catch (error) {
    console.error(`❌ Erro ao validar questão ${index + 1}:`, error);
    throw error;
  }
}

// POST /api/questions/bulk - Criar múltiplas questões
app.post('/api/questions/bulk', async (req, res) => {
  try {
    // Validar que o body é um array
    if (!Array.isArray(req.body)) {
      return res.status(400).json({
        error: 'Invalid request body',
        details: 'O body deve ser um array de questões'
      });
    }
    
    if (req.body.length === 0) {
      return res.status(400).json({
        error: 'Empty array',
        details: 'Nenhuma questão fornecida'
      });
    }
    
    console.log(`📥 Recebendo ${req.body.length} questão(ões) para criar`);
    
    // Validar e limpar cada questão
    const cleanedQuestions = [];
    const validationErrors = [];
    
    for (let i = 0; i < req.body.length; i++) {
      try {
        const cleaned = validateAndCleanQuestion(req.body[i], i + 1);
        cleanedQuestions.push(cleaned);
      } catch (error) {
        console.error(`❌ Erro ao processar questão ${i + 1}:`, error);
        validationErrors.push({
          index: i + 1,
          error: error.message
        });
      }
    }
    
    // Se todas as questões falharam na validação
    if (cleanedQuestions.length === 0) {
      return res.status(400).json({
        error: 'Nenhuma questão válida',
        details: 'Todas as questões falharam na validação',
        errors: validationErrors
      });
    }
    
    // Se algumas questões falharam, avisar mas continuar
    if (validationErrors.length > 0) {
      console.warn(`⚠️ ${validationErrors.length} questão(ões) falharam na validação, mas ${cleanedQuestions.length} serão processadas`);
    }
    
    // Garantir que nenhuma questão tenha correctAnswer sem options
    const finalQuestions = cleanedQuestions.map((q, idx) => {
      if (q.correctAnswer && q.options.length === 0) {
        console.warn(`⚠️ Questão ${idx + 1}: Removendo correctAnswer "${q.correctAnswer}" pois não há alternativas`);
        q.correctAnswer = null;
      }
      return q;
    });
    
    console.log(`📝 Criando ${finalQuestions.length} questão(ões) válida(s)...`);
    if (finalQuestions.length > 0) {
      console.log('📋 Primeira questão exemplo:', JSON.stringify(finalQuestions[0], null, 2));
    }
    
    // Tentar criar as questões
    try {
      const result = await prisma.question.createMany({
        data: finalQuestions,
        skipDuplicates: true,
      });
      
      console.log(`✅ ${result.count} questão(ões) criada(s) com sucesso`);
      
      res.json({
        count: result.count,
        total: finalQuestions.length,
        skipped: finalQuestions.length - result.count,
        validationErrors: validationErrors.length > 0 ? validationErrors : undefined
      });
    } catch (prismaError) {
      // Log detalhado do erro do Prisma
      console.error('❌ ERRO DO PRISMA AO CRIAR QUESTÕES:');
      console.error('Código do erro:', prismaError.code);
      console.error('Mensagem:', prismaError.message);
      console.error('Meta:', JSON.stringify(prismaError.meta, null, 2));
      console.error('Stack completo:', prismaError.stack);
      console.error('Primeira questão que causou erro:', JSON.stringify(finalQuestions[0], null, 2));
      
      // Retornar erro específico baseado no código do Prisma
      if (prismaError.code === 'P2002') {
        return res.status(400).json({
          error: 'Erro de duplicação',
          details: 'Uma ou mais questões já existem no banco de dados',
          prismaCode: prismaError.code,
          prismaMessage: prismaError.message
        });
      }
      
      if (prismaError.code === 'P2003') {
        return res.status(400).json({
          error: 'Erro de referência',
          details: 'Referência inválida em um campo',
          prismaCode: prismaError.code,
          prismaMessage: prismaError.message
        });
      }
      
      if (prismaError.code === 'P2011') {
        return res.status(400).json({
          error: 'Erro de constraint',
          details: 'Violação de constraint do banco de dados',
          prismaCode: prismaError.code,
          prismaMessage: prismaError.message
        });
      }
      
      // Erro genérico do Prisma
      return res.status(500).json({
        error: 'Erro do banco de dados ao criar questões',
        details: prismaError.message || 'Erro desconhecido do Prisma',
        prismaCode: prismaError.code || 'UNKNOWN',
        prismaMeta: prismaError.meta
      });
    }
  } catch (error) {
    // Erro geral não capturado
    console.error('❌ ERRO GERAL AO PROCESSAR REQUISIÇÃO:');
    console.error('Tipo:', error.constructor.name);
    console.error('Mensagem:', error.message);
    console.error('Stack completo:', error.stack);
    console.error('Body recebido:', JSON.stringify(req.body, null, 2));
    
    res.status(500).json({
      error: 'Erro ao processar requisição',
      details: error.message || 'Erro desconhecido',
      type: error.constructor.name
    });
  }
});

// PUT /api/questions/:id - Atualizar questão
app.put('/api/questions/:id', async (req, res) => {
  try {
    const question = await prisma.question.update({
      where: { id: req.params.id },
      data: req.body,
    });
    res.json(question);
  } catch (error) {
    console.error('Error updating question:', error);
    res.status(500).json({ error: 'Failed to update question' });
  }
});

// DELETE /api/questions/:id - Deletar questão
app.delete('/api/questions/:id', async (req, res) => {
  try {
    await prisma.question.delete({
      where: { id: req.params.id },
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting question:', error);
    res.status(500).json({ error: 'Failed to delete question' });
  }
});

// DELETE /api/questions - Deletar todas as questões
app.delete('/api/questions', async (req, res) => {
  try {
    await prisma.question.deleteMany();
    // Também limpar estatísticas
    await prisma.studyStats.updateMany({
      data: {
        totalStudyTime: 0,
        lastStudyDate: null,
        studyStreak: 0,
      },
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting all questions:', error);
    res.status(500).json({ error: 'Failed to delete all questions' });
  }
});

// ==================== FLASHCARDS ====================

// GET /api/flashcards - Listar todos os flashcards
app.get('/api/flashcards', async (req, res) => {
  try {
    const flashcards = await prisma.flashcard.findMany({
      orderBy: { createdAt: 'desc' },
    });
    res.json(flashcards);
  } catch (error) {
    console.error('Error fetching flashcards:', error);
    res.status(500).json({ error: 'Failed to fetch flashcards' });
  }
});

// POST /api/flashcards - Criar novo flashcard
app.post('/api/flashcards', async (req, res) => {
  try {
    const data = { ...req.body };
    // Converter strings de data para DateTime
    if (data.nextReviewDate && typeof data.nextReviewDate === 'string') {
      data.nextReviewDate = new Date(data.nextReviewDate);
    }
    if (data.lastReviewed && typeof data.lastReviewed === 'string') {
      data.lastReviewed = new Date(data.lastReviewed);
    }
    // Remover campos que não existem no schema
    delete data.id; // ID será gerado pelo Prisma
    
    const flashcard = await prisma.flashcard.create({
      data,
    });
    res.json(flashcard);
  } catch (error) {
    console.error('Error creating flashcard:', error);
    res.status(500).json({ error: 'Failed to create flashcard', details: error.message });
  }
});

// POST /api/flashcards/bulk - Criar múltiplos flashcards
app.post('/api/flashcards/bulk', async (req, res) => {
  try {
    const flashcards = await prisma.flashcard.createMany({
      data: req.body,
      skipDuplicates: true,
    });
    res.json(flashcards);
  } catch (error) {
    console.error('Error creating flashcards:', error);
    res.status(500).json({ error: 'Failed to create flashcards' });
  }
});

// PUT /api/flashcards/:id - Atualizar flashcard
app.put('/api/flashcards/:id', async (req, res) => {
  try {
    const data = { ...req.body };
    // Converter strings de data para DateTime
    if (data.nextReviewDate && typeof data.nextReviewDate === 'string') {
      data.nextReviewDate = new Date(data.nextReviewDate);
    }
    if (data.lastReviewed && typeof data.lastReviewed === 'string') {
      data.lastReviewed = new Date(data.lastReviewed);
    }
    // Não permitir atualizar ID
    delete data.id;
    
    const flashcard = await prisma.flashcard.update({
      where: { id: req.params.id },
      data,
    });
    res.json(flashcard);
  } catch (error) {
    console.error('Error updating flashcard:', error);
    res.status(500).json({ error: 'Failed to update flashcard', details: error.message });
  }
});

// DELETE /api/flashcards/:id - Deletar flashcard
app.delete('/api/flashcards/:id', async (req, res) => {
  try {
    await prisma.flashcard.delete({
      where: { id: req.params.id },
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting flashcard:', error);
    res.status(500).json({ error: 'Failed to delete flashcard' });
  }
});

// DELETE /api/flashcards - Deletar todos os flashcards
app.delete('/api/flashcards', async (req, res) => {
  try {
    await prisma.flashcard.deleteMany();
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting all flashcards:', error);
    res.status(500).json({ error: 'Failed to delete all flashcards' });
  }
});

// ==================== FLASHCARD ACTIVITY ====================

// GET /api/flashcard-activity - Obter atividade de flashcards
app.get('/api/flashcard-activity', async (req, res) => {
  try {
    const activities = await prisma.flashcardActivity.findMany({
      orderBy: { date: 'desc' },
    });
    
    // Converter para formato { "YYYY-MM-DD": count }
    const activityMap = {};
    activities.forEach(activity => {
      const dateKey = activity.date.toISOString().split('T')[0];
      activityMap[dateKey] = activity.count;
    });
    
    res.json(activityMap);
  } catch (error) {
    console.error('Error fetching flashcard activity:', error);
    res.status(500).json({ error: 'Failed to fetch flashcard activity' });
  }
});

// POST /api/flashcard-activity - Registrar atividade de flashcard
app.post('/api/flashcard-activity', async (req, res) => {
  try {
    const { date } = req.body;
    const dateObj = new Date(date);
    dateObj.setHours(0, 0, 0, 0);
    
    const activity = await prisma.flashcardActivity.upsert({
      where: { date: dateObj },
      update: {
        count: { increment: 1 },
      },
      create: {
        date: dateObj,
        count: 1,
      },
    });
    
    res.json(activity);
  } catch (error) {
    console.error('Error creating flashcard activity:', error);
    res.status(500).json({ error: 'Failed to create flashcard activity' });
  }
});

// ==================== STUDY STATS ====================

// GET /api/study-stats - Obter estatísticas de estudo
app.get('/api/study-stats', async (req, res) => {
  try {
    let stats = await prisma.studyStats.findFirst();
    
    if (!stats) {
      stats = await prisma.studyStats.create({
        data: {
          totalStudyTime: 0,
          studyStreak: 0,
        },
      });
    }
    
    res.json(stats);
  } catch (error) {
    console.error('Error fetching study stats:', error);
    res.status(500).json({ error: 'Failed to fetch study stats' });
  }
});

// PUT /api/study-stats - Atualizar estatísticas de estudo
app.put('/api/study-stats', async (req, res) => {
  try {
    let stats = await prisma.studyStats.findFirst();
    
    if (!stats) {
      stats = await prisma.studyStats.create({
        data: req.body,
      });
    } else {
      stats = await prisma.studyStats.update({
        where: { id: stats.id },
        data: req.body,
      });
    }
    
    res.json(stats);
  } catch (error) {
    console.error('Error updating study stats:', error);
    res.status(500).json({ error: 'Failed to update study stats' });
  }
});

// ==================== AI QUESTION EXTRACTION ====================

// POST /api/transcribe-text - Transcrever e limpar texto usando IA
app.post('/api/transcribe-text', async (req, res) => {
  try {
    const { text } = req.body;
    
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Texto é obrigatório' });
    }

    if (!process.env.OPENAI_API_KEY) {
      return res.json({ transcribedText: text }); // Retorna texto original se não houver API key
    }

    console.log('📝 Transcrevendo e limpando texto com IA...');
    console.log(`📏 Tamanho original: ${text.length} caracteres`);

    // Dividir em chunks se necessário
    const maxChunkSize = 15000;
    const chunks = [];
    for (let i = 0; i < text.length; i += maxChunkSize) {
      chunks.push(text.slice(i, i + maxChunkSize));
    }

    const transcribedChunks = [];

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      
      const prompt = `Você é um especialista em transcrever e limpar textos de provas e questões acadêmicas.

Sua tarefa é receber um texto extraído de um PDF ou DOCX e transcrevê-lo de forma limpa e organizada, preservando a estrutura das questões.

INSTRUÇÕES:
1. Mantenha TODA a informação original - não remova nenhum conteúdo
2. Corrija erros de formatação comuns (espaços duplos, quebras de linha incorretas)
3. Organize o texto de forma clara, preservando a estrutura das questões
4. Mantenha números de questões, alternativas (A, B, C, D, E) e todo o conteúdo
5. Corrija caracteres mal formatados ou corrompidos
6. Preserve quebras de linha importantes (entre questões, entre alternativas)
7. Normalize espaçamento e formatação

IMPORTANTE:
- NÃO adicione informações que não estão no texto original
- NÃO remova nenhum conteúdo
- Apenas limpe, organize e corrija formatação
- Mantenha a estrutura original das questões

Texto para transcrever:

${chunk}`;

      try {
        const { text: transcribed } = await generateText({
          model: openai('gpt-4o-mini'),
          prompt: prompt,
          temperature: 0.1,
        });

        transcribedChunks.push(transcribed);
        console.log(`✅ Chunk ${i + 1}/${chunks.length} transcrito`);
      } catch (error) {
        console.error(`❌ Erro ao transcrever chunk ${i + 1}:`, error);
        transcribedChunks.push(chunk); // Usa original se falhar
      }
    }

    const transcribedText = transcribedChunks.join('\n\n');
    console.log(`📏 Tamanho transcrito: ${transcribedText.length} caracteres`);

    res.json({ transcribedText });
  } catch (error) {
    console.error('❌ Erro ao transcrever texto:', error);
    res.json({ transcribedText: req.body.text }); // Retorna original em caso de erro
  }
});

// Schema Zod baseado no prompt especializado fornecido
const questionSchema = z.object({
  number: z.number().nullable().describe('Número da questão quando identificável (ex: 23, 24)'),
  enunciado: z.string().min(10).describe('Texto limpo do enunciado da questão, sem alternativas e sem ruídos'),
  options: z.array(z.string().min(1)).min(0).max(5).describe('Array com as alternativas extraídas (sem letras A), B), etc.)'),
  correctAnswer: z.enum(['A', 'B', 'C', 'D', 'E']).nullable().describe('Letra da resposta correta ou null se não houver gabarito'),
  needsReview: z.boolean().describe('true se a questão precisa revisão (enunciado/options não claros, menos de 2 opções, ou enunciado < 10 chars)'),
});

const questionsExtractionSchema = z.object({
  questions: z.array(questionSchema).describe('Array de questões extraídas e estruturadas'),
});

// POST /api/extract-questions - Extrair questões usando IA
app.post('/api/extract-questions', async (req, res) => {
  console.log('🚀 /api/extract-questions chamada');
  try {
    const { text, defaults } = req.body;
    console.log(`📝 Texto recebido: ${text?.length || 0} caracteres`);
    console.log(`📄 Primeiros 300 chars: "${text?.substring(0, 300)}..."`);
    
    // TESTE RÁPIDO: Se o texto contém alternativas a) b) c), processar diretamente
    if (text && text.includes('a)') && text.includes('b)') && text.includes('c)')) {
      console.log('🎯 Detectado padrão a) b) c) - processando diretamente');
      
      // Dividir em questões individuais primeiro
      const questionBlocks = text.split(/(?=\*\*\d+\.|\d+\.)/g).filter(block => block.trim().length > 0);
      console.log(`📋 Encontrados ${questionBlocks.length} blocos de questão`);
      
      const extractedQuestions = [];
      
      for (const block of questionBlocks) {
        if (block.includes('a)') && block.includes('b)')) {
          console.log(`🔍 Processando bloco: "${block.substring(0, 100)}..."`);
          
          const options = extractOptionsFromRawText(block);
          if (options.length >= 2) {
            // Extrair número da questão
            const numberMatch = block.match(/(?:\*\*)?(\d+)[\.\)]/);
            const questionNumber = numberMatch ? parseInt(numberMatch[1]) : null;
            
            // Extrair enunciado removendo as alternativas
            let questionText = block;
            options.forEach((opt, idx) => {
              const letter = String.fromCharCode(97 + idx); // a, b, c, d, e
              questionText = questionText.replace(new RegExp(`${letter}\\)\\s*${opt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'gi'), '');
            });
            
            // Limpar enunciado
            questionText = questionText
              .replace(/\*\*/g, '') // Remover negrito
              .replace(/^\d+[\.\)]\s*/, '') // Remover numeração
              .trim();
            
            const question = {
              text: questionText,
              options: options,
              correctAnswer: null,
              subject: defaults?.subject || null,
              year: defaults?.year || null,
              source: defaults?.source || null,
              difficulty: null,
              attempts: 0,
              correct: 0,
              lastAttemptCorrect: null
            };
            
            extractedQuestions.push(question);
            console.log(`✅ Questão ${questionNumber} extraída: "${question.text.substring(0, 50)}..." com ${question.options.length} opções`);
          }
        }
      }
      
      if (extractedQuestions.length > 0) {
        console.log(`🎉 Total de ${extractedQuestions.length} questão(ões) extraída(s) diretamente`);
        return res.json({ questions: extractedQuestions });
      }
    }
    
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Texto é obrigatório' });
    }

    // Verificar se há API key do OpenAI
    if (!process.env.OPENAI_API_KEY) {
      console.warn('⚠️ OPENAI_API_KEY não configurada. Retornando vazio para usar fallback no frontend.');
      return res.json({ questions: [] });
    }

    console.log('🤖 Processando texto com IA...');
    console.log(`📝 Tamanho do texto: ${text.length} caracteres`);

    // Dividir o texto em chunks inteligentes para não quebrar questões
    const maxChunkSize = 12000; // ~12k caracteres por chunk
    const chunks = [];
    
    if (text.length <= maxChunkSize) {
      chunks.push(text);
    } else {
      // Tentar dividir por questões primeiro
      const questionBoundaries = [...text.matchAll(/(?:^|\n)\s*(\d+)[\.\)]\s*/g)];
      
      if (questionBoundaries.length > 1) {
        console.log(`📊 Encontradas ${questionBoundaries.length} possíveis divisões por questão`);
        
        let currentChunk = '';
        let lastIndex = 0;
        
        for (let i = 0; i < questionBoundaries.length; i++) {
          const boundary = questionBoundaries[i];
          const nextBoundary = questionBoundaries[i + 1];
          
          // Extrair texto da questão atual
          const endIndex = nextBoundary ? nextBoundary.index : text.length;
          const questionText = text.substring(lastIndex, endIndex);
          
          // Verificar se adicionar esta questão excederia o limite
          if (currentChunk.length + questionText.length > maxChunkSize && currentChunk.length > 0) {
            chunks.push(currentChunk.trim());
            currentChunk = questionText;
          } else {
            currentChunk += questionText;
          }
          
          lastIndex = endIndex;
        }
        
        if (currentChunk.trim()) {
          chunks.push(currentChunk.trim());
        }
      } else {
        // Fallback: dividir por tamanho simples
        console.log(`📄 Dividindo por tamanho (não foram encontradas questões numeradas)`);
        for (let i = 0; i < text.length; i += maxChunkSize) {
          chunks.push(text.slice(i, i + maxChunkSize));
        }
      }
    }

    console.log(`📦 Dividido em ${chunks.length} chunk(s)`);

    const allQuestions = [];

    for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex++) {
      const chunk = chunks[chunkIndex];
      
      const systemPrompt = `Você é um parser especializado em transformar TEXTO extraído de provas em JSON estruturado de questões.

FORMATO ESPECÍFICO DAS QUESTÕES:
⭐ ENUNCIADOS: Geralmente estão em NEGRITO, MAIÚSCULO ou formatação destacada
⭐ ALTERNATIVAS: Seguem o padrão a) texto b) texto c) texto d) texto e) (letras MINÚSCULAS)
⭐ NUMERAÇÃO: Questões numeradas como "1.", "2)", "Questão 1", etc.

INSTRUÇÕES GERAIS:
- Entrada: um bloco de texto bruto extraído de PDF/DOCX (pode ter quebras de linha estranhas, cabeçalhos/rodapés e ruído).
- Saída: **apenas JSON válido** com o formato especificado.
- Use temperatura 0. Seja consistente.

REGRAS ESPECÍFICAS:
1. DETECTE o número da questão quando possível (ex: "23", "23." ou "23)"); se não conseguir, use null.
2. ENUNCIADO: 
   - Procure por texto em NEGRITO, MAIÚSCULO ou destacado
   - Extraia APENAS o texto da pergunta, SEM as alternativas
   - Remova rodapés, cabeçalhos, "Protegido por...", etc.
   - Junte linhas quebradas do mesmo parágrafo
3. ALTERNATIVAS:
   - Identifique padrões: a) texto b) texto c) texto d) texto e)
   - Também aceite: A) B) C) D) E) ou A. B. C. D. E.
   - REMOVA as letras (a), (b), (c) do início do texto das alternativas
   - Cada alternativa deve ser apenas o texto, sem a letra
4. Se houver opções separadas por pontos (ex: "Amoxicilina. Azitromicina. Eritromicina."), transforme em array.
5. correctAnswer: se encontrar gabarito (ex: "Gabarito: C", "Resposta: c"), preencha; senão null.
6. needsReview = true quando: não conseguir separar enunciado de alternativas, OU options.length < 2, OU enunciado < 10 caracteres.
7. SEPARE COMPLETAMENTE enunciado das alternativas - não misture!
8. Não inclua explicações ou texto fora do JSON.

EXEMPLO:
Entrada: "**1. Qual é a capital do Brasil?** a) São Paulo b) Rio de Janeiro c) Brasília d) Belo Horizonte"
Saída: {"number": 1, "enunciado": "Qual é a capital do Brasil?", "options": ["São Paulo", "Rio de Janeiro", "Brasília", "Belo Horizonte"], "correctAnswer": null, "needsReview": false}`;

      const userPrompt = `<TEXTO_AQUI>

${chunk}

</TEXTO_AQUI>

Processe o bloco acima e devolva apenas o JSON válido no formato:

{
  "questions": [
    {
      "number": <int|null>,
      "enunciado": "<texto limpo do enunciado>",
      "options": ["<opt A>", "<opt B>", "<opt C>", ...],
      "correctAnswer": "A|B|C|D|E|null",
      "needsReview": true|false
    },
    ...
  ]
}

${chunkIndex < chunks.length - 1 ? '\n[CONTEXTO: Este é um fragmento de documento maior. Mantenha consistência na extração.]' : ''}`;

          try {
            let object = null;
            
            // Tentar usar IA se a API key estiver configurada
            console.log(`🔑 hasOpenAIKey: ${hasOpenAIKey}`);
            if (hasOpenAIKey) {
              try {
                const result = await generateObject({
                  model: openai('gpt-4o'),
                  schema: questionsExtractionSchema,
                  messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userPrompt }
                  ],
                  temperature: 0, // Temperatura 0 conforme solicitado
                  maxTokens: 4000,
                });
                object = result.object;
                console.log(`🤖 IA processou chunk ${chunkIndex + 1}: ${object.questions?.length || 0} questões encontradas`);
              } catch (aiError) {
                console.warn(`⚠️ Erro na IA para chunk ${chunkIndex + 1}, usando fallback regex:`, aiError.message);
                object = null;
              }
            }
            
            // Fallback para regex se IA não disponível ou falhou
            if (!object || !object.questions || object.questions.length === 0) {
              console.log(`🔄 Usando extração regex para chunk ${chunkIndex + 1}`);
              console.log(`📋 Texto do chunk: "${chunk.substring(0, 200)}..."`);
              
              // Resetar object para garantir que o fallback seja executado
              object = null;
              
              // Tentar dividir o texto em múltiplas questões primeiro
              // Padrões para detectar início de questões (incluindo texto em negrito)
              const multipleQuestionsPattern = /(?:^|\n)\s*(?:\*\*)?(\d+)[\.\)]\s*(.+?)(?=(?:^|\n)\s*(?:\*\*)?(\d+)[\.\)]\s*|$)/gis;
              const questionMatches = [...chunk.matchAll(multipleQuestionsPattern)];
              
              console.log(`🔍 Tentando dividir texto em múltiplas questões...`);
              console.log(`📋 Encontradas ${questionMatches.length} possíveis questões`);
              console.log(`🔍 Chunk sendo processado: "${chunk.substring(0, 200)}..."`);
              
              if (questionMatches.length > 0) {
                questionMatches.forEach((match, idx) => {
                  console.log(`  Questão ${idx + 1}: Número ${match[1]}, Texto: "${match[2].substring(0, 100)}..."`);
                });
              }
              
              if (questionMatches.length > 1) {
                // Múltiplas questões encontradas
                const extractedQuestions = [];
                
                questionMatches.forEach((match, idx) => {
                  const questionNumber = parseInt(match[1]);
                  let questionText = match[2].trim();
                  
                  console.log(`📝 Processando questão ${questionNumber}: "${questionText.substring(0, 100)}..."`);
                  
                  // Extrair alternativas desta questão específica
                  const regexOptions = extractOptionsFromRawText(questionText);
                  console.log(`🔍 Questão ${questionNumber}: ${regexOptions.length} opções encontradas`);
                  
                  if (regexOptions.length >= 2) {
                    // Remover alternativas do texto da questão
                    let cleanedText = questionText;
                    regexOptions.forEach(opt => {
                      cleanedText = cleanedText.replace(new RegExp(`\\s*([A-Ea-e][\\)\\.\\s-]?|\\([A-Ea-e]\\))\\s*${escapeRegExp(opt)}`, 'gi'), '');
                    });
                    cleanedText = cleanedText.trim();
                    
                    extractedQuestions.push({
                      number: questionNumber,
                      enunciado: cleanedText,
                      options: regexOptions,
                      correctAnswer: null,
                      needsReview: false
                    });
                  } else {
                    // Questão sem alternativas identificadas
                    extractedQuestions.push({
                      number: questionNumber,
                      enunciado: questionText.substring(0, Math.min(questionText.length, 500)),
                      options: [],
                      correctAnswer: null,
                      needsReview: true
                    });
                  }
                });
                
                object = { questions: extractedQuestions };
                console.log(`✅ Regex extraiu ${extractedQuestions.length} questões múltiplas`);
              } else {
                // Tentar extrair questão única (incluindo texto em negrito)
                const questionMatch = chunk.match(/(?:\*\*)?(\d+)[\.\)]\s*(.+?)$/s);
                let questionText = chunk;
                let questionNumber = null;
                
                if (questionMatch) {
                  questionNumber = parseInt(questionMatch[1]);
                  questionText = questionMatch[2].trim();
                  console.log(`🔢 Questão única ${questionNumber} identificada`);
                } else {
                  console.log(`⚠️ Número da questão não identificado, tratando como questão única`);
                }
                
                console.log(`📝 Texto da questão: "${questionText.substring(0, 150)}..."`);
                
                // Extrair alternativas usando regex
                const regexOptions = extractOptionsFromRawText(questionText);
                console.log(`🔍 Regex encontrou ${regexOptions.length} opções:`, regexOptions);
                
                if (regexOptions.length >= 2) {
                  // Remover alternativas do texto da questão
                  let cleanedText = questionText;
                  regexOptions.forEach(opt => {
                    cleanedText = cleanedText.replace(new RegExp(`\\s*([A-Ea-e][\\)\\.\\s-]?|\\([A-Ea-e]\\))\\s*${escapeRegExp(opt)}`, 'gi'), '');
                  });
                  cleanedText = cleanedText.trim();
                  
                  object = {
                    questions: [{
                      number: questionNumber,
                      enunciado: cleanedText || questionText.substring(0, Math.min(questionText.length, 200)),
                      options: regexOptions,
                      correctAnswer: null,
                      needsReview: false
                    }]
                  };
                  console.log(`✅ Regex extraiu questão ${questionNumber || 'sem número'} com ${regexOptions.length} opções`);
                } else {
                  // Se não conseguiu extrair alternativas, criar questão sem opções
                  object = {
                    questions: [{
                      number: questionNumber,
                      enunciado: questionText.substring(0, Math.min(questionText.length, 500)),
                      options: [],
                      correctAnswer: null,
                      needsReview: true
                    }]
                  };
                  console.log(`⚠️ Regex criou questão ${questionNumber || 'sem número'} sem alternativas (needsReview: true)`);
                }
              }
            }

        if (object.questions && object.questions.length > 0) {
          // Processar questões do novo formato (enunciado, number, needsReview)
          const questionsWithDefaults = object.questions.map((q, idx) => {
            // Limpar e validar enunciado
            let enunciado = q.enunciado && typeof q.enunciado === 'string' 
              ? cleanStringForPostgres(q.enunciado.trim()) 
              : '';
            
            // Validar e limpar options
            let options = [];
            if (q.options && Array.isArray(q.options)) {
              options = q.options
                .filter(opt => opt && typeof opt === 'string' && opt.trim().length > 0)
                .map(opt => cleanStringForPostgres(opt.trim()));
            }

            // Fallback: se needsReview é true ou não há opções suficientes, tentar extração manual
            if ((q.needsReview || options.length < 2) && enunciado.length > 0) {
              const extractedFromText = extractOptionsFromRawText(enunciado);
              if (extractedFromText.length >= 2) {
                options = extractedFromText.map(opt => cleanStringForPostgres(opt));
                // Remover opções do enunciado
                options.forEach(opt => {
                  enunciado = enunciado.replace(new RegExp(`\\s*([A-Ea-e][\\)\\.\\s-]?|\\([A-Ea-e]\\))\\s*${escapeRegExp(opt)}`, 'gi'), '');
                });
                enunciado = enunciado.trim();
                console.log(`🔧 Fallback: Questão ${q.number || idx + 1} - ${options.length} opções extraídas manualmente`);
              }
            }

            // Validar correctAnswer
            let correctAnswer = q.correctAnswer;
            if (correctAnswer) {
              correctAnswer = String(correctAnswer).trim().toUpperCase();
              if (!/^[A-E]$/.test(correctAnswer)) {
                console.warn(`⚠️ Questão ${q.number || idx + 1}: Resposta inválida "${correctAnswer}", definindo como null`);
                correctAnswer = null;
              }
            } else {
              correctAnswer = null;
            }

            // Se não houver opções suficientes, não pode haver correctAnswer
            if (options.length < 2) {
              correctAnswer = null;
            }

            // Construir questão no formato esperado pelo banco
            const cleaned = {
              text: enunciado,
              options: options,
              correctAnswer: correctAnswer,
              explanation: null,
              subject: defaults?.subject || null,
              year: defaults?.year || null,
              source: defaults?.source || null,
              difficulty: null,
              attempts: 0,
              correct: 0,
              lastAttemptCorrect: null,
            };

            return cleaned;
          }).filter(q => {
            // Filtrar apenas questões com enunciado válido (mínimo 10 caracteres)
            const isValid = q.text && q.text.length >= 10;
            if (!isValid) {
              console.warn('❌ Questão filtrada (enunciado insuficiente):', { text: q.text?.substring(0, 50) + '...' });
            }
            return isValid;
          });

          allQuestions.push(...questionsWithDefaults);
          console.log(`✅ Chunk ${chunkIndex + 1}/${chunks.length}: ${questionsWithDefaults.length} questão(ões) extraída(s) com parser especializado`);
        } else {
          console.warn(`⚠️ Chunk ${chunkIndex + 1}/${chunks.length}: Nenhuma questão encontrada pelo parser`);
        }
      } catch (error) {
        console.error(`❌ Erro ao processar chunk ${chunkIndex + 1}:`, error);
        // Continua processando outros chunks mesmo se um falhar
      }
    }

    console.log(`🎉 Total: ${allQuestions.length} questão(ões) extraída(s)`);

    if (allQuestions.length === 0) {
      console.log('ℹ️ Nenhuma questão extraída com IA. O frontend usará o método de fallback.');
    }

    console.log(`✅ Total de questões processadas: ${allQuestions.length}`);
    console.log(`📋 Questões finais:`, allQuestions.map(q => ({ text: q.text?.substring(0, 50), options: q.options?.length })));
    res.json({ questions: allQuestions });
  } catch (error) {
    console.error('❌ Erro ao extrair questões:', error);
    console.error('Stack trace:', error.stack);
    // Retorna array vazio para que o frontend use o fallback
    res.json({ questions: [] });
  }
});

// POST /api/identify-answers - Identificar respostas corretas usando IA
app.post('/api/identify-answers', async (req, res) => {
  try {
    const { questions } = req.body;
    
    if (!questions || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: 'Array de questões é obrigatório' });
    }

    // Verificar se há API key do OpenAI
    if (!process.env.OPENAI_API_KEY) {
      console.warn('⚠️ OPENAI_API_KEY não configurada. Não é possível identificar respostas automaticamente.');
      return res.json({ questions: questions }); // Retorna questões sem alteração
    }

    console.log(`🤖 Identificando respostas para ${questions.length} questão(ões)...`);

    const questionsWithAnswers = [];

    // Processar questões em lotes para não exceder limites de contexto
    const batchSize = 5;
    for (let i = 0; i < questions.length; i += batchSize) {
      const batch = questions.slice(i, i + batchSize);
      
      const prompt = `Você é um especialista em questões de múltipla escolha.

Analise as seguintes questões e identifique qual alternativa está CORRETA para cada uma.

Para cada questão, você deve:
1. Analisar o texto da questão cuidadosamente
2. Analisar todas as alternativas fornecidas
3. Identificar qual alternativa (A, B, C, D ou E) está correta baseado no conhecimento, lógica e conteúdo da questão

IMPORTANTE:
- Para cada questão, retorne o número da questão e a letra da resposta correta (A, B, C, D ou E)
- Se não conseguir identificar com certeza, retorne null para a resposta
- Seja preciso e baseie-se no conteúdo e conhecimento sobre o assunto
- Retorne as respostas no formato: questionNumber (número da questão) e correctAnswer (letra A-E ou null)

Questões para análise:

${batch.map((q, idx) => `
Questão ${i + idx + 1}:
${q.text}

Alternativas:
${q.options && q.options.length > 0 
  ? q.options.map((opt, optIdx) => `${String.fromCharCode(65 + optIdx)}) ${opt}`).join('\n')
  : 'Nenhuma alternativa fornecida'}
`).join('\n---\n')}`;

      try {
        const answerSchema = z.object({
          answers: z.array(z.object({
            questionNumber: z.number(),
            correctAnswer: z.string().regex(/^[A-E]$/i).nullable().optional(),
          })),
        });

        const { object } = await generateObject({
          model: openai('gpt-4o-mini'),
          schema: answerSchema,
          prompt: prompt,
          temperature: 0.1,
        });

        if (object.answers && Array.isArray(object.answers)) {
          batch.forEach((question, batchIdx) => {
            const questionNum = i + batchIdx + 1;
            const identified = object.answers.find(a => a.questionNumber === questionNum) || 
                              object.answers[batchIdx];
            
            if (identified && identified.correctAnswer && /^[A-E]$/i.test(identified.correctAnswer)) {
              questionsWithAnswers.push({
                ...question,
                correctAnswer: identified.correctAnswer.toUpperCase(),
              });
              console.log(`✅ Questão ${questionNum}: Resposta identificada como ${identified.correctAnswer.toUpperCase()}`);
            } else {
              questionsWithAnswers.push(question); // Mantém questão sem resposta
              console.log(`⚠️ Questão ${questionNum}: Não foi possível identificar resposta`);
            }
          });
        } else {
          // Se não retornou respostas, mantém questões originais
          batch.forEach(q => questionsWithAnswers.push(q));
        }
      } catch (error) {
        console.error(`❌ Erro ao processar lote ${Math.floor(i / batchSize) + 1}:`, error);
        // Em caso de erro, mantém as questões originais
        batch.forEach(q => questionsWithAnswers.push(q));
      }
    }

    console.log(`🎉 Processamento concluído: ${questionsWithAnswers.filter(q => q.correctAnswer).length} de ${questions.length} questões com resposta identificada`);

    res.json({ questions: questionsWithAnswers });
  } catch (error) {
    console.error('❌ Erro ao identificar respostas:', error);
    // Em caso de erro, retorna questões originais
    res.json({ questions: req.body.questions || [] });
  }
});

// Rota de debug para testar extração
app.post('/api/debug-extract', async (req, res) => {
  try {
    const { text } = req.body;
    console.log('🔧 DEBUG: Testando extração de questões');
    console.log('📝 Texto recebido:', text.substring(0, 200) + '...');
    
    // Testar função de extração diretamente
    const options = extractOptionsFromRawText(text);
    console.log('🔍 Opções extraídas:', options);
    
    // Testar padrão de múltiplas questões
    const multipleQuestionsPattern = /(?:^|\n)\s*(\d+)[\.\)]\s*(.+?)(?=(?:^|\n)\s*\d+[\.\)]\s*|$)/gis;
    const questionMatches = [...text.matchAll(multipleQuestionsPattern)];
    console.log('📊 Questões encontradas:', questionMatches.length);
    
    questionMatches.forEach((match, idx) => {
      console.log(`Questão ${idx + 1}: Número ${match[1]}, Texto: "${match[2].substring(0, 100)}..."`);
    });
    
    res.json({
      optionsFound: options,
      questionsFound: questionMatches.length,
      questionsDetails: questionMatches.map(m => ({ number: m[1], text: m[2].substring(0, 100) }))
    });
  } catch (error) {
    console.error('❌ Erro no debug:', error);
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📡 API endpoints available at http://localhost:${PORT}/api`);
  console.log(`🔧 Debug endpoint: http://localhost:${PORT}/api/debug-extract`);
}).on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`❌ Port ${PORT} is already in use. Please stop the other process or change the PORT.`);
  } else {
    console.error('❌ Server error:', err);
  }
  process.exit(1);
});

