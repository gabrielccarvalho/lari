import 'dotenv/config';
import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import cors from '@fastify/cors';
import { PrismaClient } from '@prisma/client';
import { openai } from '@ai-sdk/openai';
import { generateObject, generateText } from 'ai';
import { z } from 'zod';
import { registerUploadRoutes } from './uploadRoutes.js';
import { extractPdfText } from './pdfExtractor.js';
import { extractDocxText } from './docxExtractor.js';

const fastify = Fastify({
  logger: true
});

const prisma = new PrismaClient();

// Helper function to check if OpenAI key is available
const hasOpenAIKey = !!process.env.OPENAI_API_KEY;

// Register plugins
async function build() {
  // CORS
  await fastify.register(cors, {
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
  });

  // Multipart for file uploads
  await fastify.register(multipart, {
    limits: {
      fileSize: 50 * 1024 * 1024 // 50MB
    }
  });

  // Register upload routes
  await registerUploadRoutes(fastify);

  // ==================== QUESTIONS ====================

  // GET /api/questions - List all questions
  fastify.get('/api/questions', async (request, reply) => {
    try {
      const questions = await prisma.question.findMany({
        orderBy: { createdAt: 'desc' },
      });
      return questions;
    } catch (error) {
      fastify.log.error(error);
      reply.code(500).send({ error: 'Failed to fetch questions' });
    }
  });

  // POST /api/questions - Create new question
  fastify.post('/api/questions', async (request, reply) => {
    try {
      const data = { ...request.body };
      // Ensure optional fields are null if empty
      if (!data.subject || data.subject.trim() === '') data.subject = null;
      if (!data.year || isNaN(data.year)) data.year = null;
      if (!data.source || data.source.trim() === '') data.source = null;
      if (!data.explanation || data.explanation.trim() === '') data.explanation = null;
      // Remove fields that don't exist in schema
      delete data.id;
      delete data.answer;
      
      const question = await prisma.question.create({
        data,
      });
      return question;
    } catch (error) {
      fastify.log.error(error);
      reply.code(500).send({ error: 'Failed to create question', details: error.message });
    }
  });

  // Helper function to clean strings for PostgreSQL
  function cleanStringForPostgres(str) {
    if (!str || typeof str !== 'string') {
      return str;
    }
    
    let cleaned = str.replace(/\0/g, '').replace(/\u0000/g, '');
    cleaned = cleaned.replace(/[\x01-\x08\x0B-\x0C\x0E-\x1F\x7F-\x9F]/g, '');
    cleaned = cleaned.replace(/\uFFFD/g, '');
    
    cleaned = cleaned
      .split('')
      .filter(char => {
        const code = char.charCodeAt(0);
        return code === 9 || code === 10 || code === 13 || (code >= 32 && code <= 126) || code >= 160;
      })
      .join('');
    
    cleaned = cleaned.replace(/\s+/g, ' ').trim();
    
    return cleaned;
  }

  // Helper function to extract options from raw text
  function extractOptionsFromRawText(text) {
    if (!text || typeof text !== 'string') {
      return [];
    }
    
    const lowercasePattern = /([a-e])\)\s*([^)]+?)(?=\s*[a-e]\)|$)/g;
    let matches = [];
    let match;
    
    while ((match = lowercasePattern.exec(text)) !== null) {
      matches.push({
        letter: match[1].toUpperCase(),
        text: match[2].trim()
      });
    }
    
    if (matches.length === 0) {
      const uppercasePattern = /([A-E])\)\s*([^)]+?)(?=\s*[A-E]\)|$)/g;
      
      while ((match = uppercasePattern.exec(text)) !== null) {
        matches.push({
          letter: match[1],
          text: match[2].trim()
        });
      }
    }
    
    if (matches.length >= 2) {
      const letters = matches.map(m => m.letter);
      const isSequential = letters.every((letter, idx) => 
        idx === 0 || letter.charCodeAt(0) === letters[idx - 1].charCodeAt(0) + 1
      );
      
      if (letters[0] === 'A' && isSequential) {
        const options = matches.map(m => m.text).filter(opt => opt.length > 0);
        return options;
      }
    }
    
    return [];
  }

  function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // Helper function to validate and clean a question
  function validateAndCleanQuestion(q, index) {
    try {
      if (!q.text || typeof q.text !== 'string' || q.text.trim().length === 0) {
        throw new Error(`Questão ${index + 1}: Campo 'text' é obrigatório e não pode estar vazio`);
      }
      
      let text = cleanStringForPostgres(q.text).trim();
      
      const MAX_TEXT_LENGTH = 50000;
      if (text.length > MAX_TEXT_LENGTH) {
        fastify.log.warn(`Questão ${index + 1}: Texto muito longo (${text.length} chars), truncando`);
        text = text.substring(0, MAX_TEXT_LENGTH);
      }
      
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
              let optText = cleanStringForPostgres(opt).trim();
              if (optText.length > 1000) {
                fastify.log.warn(`Questão ${index + 1}: Opção muito longa, truncando`);
                optText = optText.substring(0, 1000);
              }
              return optText;
            });
        } else {
          fastify.log.warn(`Questão ${index + 1}: 'options' não é array, criando array vazio`);
          options = [];
        }
      }
      
      let correctAnswer = q.correctAnswer || q.answer || null;
      if (correctAnswer) {
        correctAnswer = String(correctAnswer).trim().toUpperCase();
        if (!/^[A-E]$/.test(correctAnswer)) {
          fastify.log.warn(`Questão ${index + 1}: Resposta inválida "${correctAnswer}", definindo como null`);
          correctAnswer = null;
        }
      }
      
      if (correctAnswer && options.length === 0 && text) {
        const optionPatterns = [
          /([A-E])\)\s*([^A-E\n]+?)(?=\s*[A-E]\)|$)/gi,
          /([A-E])\.\s*([^A-E\n]+?)(?=\s*[A-E]\.|$)/gi,
          /\(([A-E])\)\s*([^(]+?)(?=\s*\([A-E]\)|$)/gi,
          /([A-E])\s*-\s*([^A-E\n]+?)(?=\s*[A-E]\s*-|$)/gi
        ];
        
        let extractedOptions = [];
        for (const pattern of optionPatterns) {
          const matches = [...text.matchAll(pattern)];
          if (matches.length >= 2) {
            extractedOptions = matches.map(match => match[2].trim());
            break;
          }
        }
        
        if (extractedOptions.length > 0) {
          options = extractedOptions;
          let cleanText = text;
          for (const pattern of optionPatterns) {
            cleanText = cleanText.replace(pattern, '').trim();
          }
          if (cleanText.length > text.length * 0.3) {
            text = cleanText;
          }
        } else {
          correctAnswer = null;
        }
      }
      
      const cleaned = {
        text: text,
        options: options,
        correctAnswer: correctAnswer || null,
        explanation: (q.explanation && typeof q.explanation === 'string' && q.explanation.trim() !== '') 
          ? cleanStringForPostgres(q.explanation).trim().substring(0, 10000)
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
      fastify.log.error(`Erro ao validar questão ${index + 1}:`, error);
      throw error;
    }
  }

  // POST /api/questions/bulk - Create multiple questions
  fastify.post('/api/questions/bulk', async (request, reply) => {
    try {
      if (!Array.isArray(request.body)) {
        return reply.code(400).send({
          error: 'Invalid request body',
          details: 'O body deve ser um array de questões'
        });
      }
      
      if (request.body.length === 0) {
        return reply.code(400).send({
          error: 'Empty array',
          details: 'Nenhuma questão fornecida'
        });
      }
      
      fastify.log.info(`Recebendo ${request.body.length} questão(ões) para criar`);
      
      const cleanedQuestions = [];
      const validationErrors = [];
      
      for (let i = 0; i < request.body.length; i++) {
        try {
          const cleaned = validateAndCleanQuestion(request.body[i], i + 1);
          cleanedQuestions.push(cleaned);
        } catch (error) {
          fastify.log.error(`Erro ao processar questão ${i + 1}:`, error);
          validationErrors.push({
            index: i + 1,
            error: error.message
          });
        }
      }
      
      if (cleanedQuestions.length === 0) {
        return reply.code(400).send({
          error: 'Nenhuma questão válida',
          details: 'Todas as questões falharam na validação',
          errors: validationErrors
        });
      }
      
      if (validationErrors.length > 0) {
        fastify.log.warn(`${validationErrors.length} questão(ões) falharam na validação, mas ${cleanedQuestions.length} serão processadas`);
      }
      
      const finalQuestions = cleanedQuestions.map((q, idx) => {
        if (q.correctAnswer && q.options.length === 0) {
          fastify.log.warn(`Questão ${idx + 1}: Removendo correctAnswer pois não há alternativas`);
          q.correctAnswer = null;
        }
        return q;
      });
      
      try {
        const result = await prisma.question.createMany({
          data: finalQuestions,
          skipDuplicates: true,
        });
        
        fastify.log.info(`${result.count} questão(ões) criada(s) com sucesso`);
        
        return {
          count: result.count,
          total: finalQuestions.length,
          skipped: finalQuestions.length - result.count,
          validationErrors: validationErrors.length > 0 ? validationErrors : undefined
        };
      } catch (prismaError) {
        fastify.log.error('ERRO DO PRISMA AO CRIAR QUESTÕES:', prismaError);
        
        if (prismaError.code === 'P2002') {
          return reply.code(400).send({
            error: 'Erro de duplicação',
            details: 'Uma ou mais questões já existem no banco de dados',
            prismaCode: prismaError.code,
            prismaMessage: prismaError.message
          });
        }
        
        if (prismaError.code === 'P2003') {
          return reply.code(400).send({
            error: 'Erro de referência',
            details: 'Referência inválida em um campo',
            prismaCode: prismaError.code,
            prismaMessage: prismaError.message
          });
        }
        
        if (prismaError.code === 'P2011') {
          return reply.code(400).send({
            error: 'Erro de constraint',
            details: 'Violação de constraint do banco de dados',
            prismaCode: prismaError.code,
            prismaMessage: prismaError.message
          });
        }
        
        return reply.code(500).send({
          error: 'Erro do banco de dados ao criar questões',
          details: prismaError.message || 'Erro desconhecido do Prisma',
          prismaCode: prismaError.code || 'UNKNOWN',
          prismaMeta: prismaError.meta
        });
      }
    } catch (error) {
      fastify.log.error('ERRO GERAL AO PROCESSAR REQUISIÇÃO:', error);
      return reply.code(500).send({
        error: 'Erro ao processar requisição',
        details: error.message || 'Erro desconhecido',
        type: error.constructor.name
      });
    }
  });

  // PUT /api/questions/:id - Update question
  fastify.put('/api/questions/:id', async (request, reply) => {
    try {
      const question = await prisma.question.update({
        where: { id: request.params.id },
        data: request.body,
      });
      return question;
    } catch (error) {
      fastify.log.error(error);
      reply.code(500).send({ error: 'Failed to update question' });
    }
  });

  // DELETE /api/questions/:id - Delete question
  fastify.delete('/api/questions/:id', async (request, reply) => {
    try {
      await prisma.question.delete({
        where: { id: request.params.id },
      });
      return { success: true };
    } catch (error) {
      fastify.log.error(error);
      reply.code(500).send({ error: 'Failed to delete question' });
    }
  });

  // DELETE /api/questions - Delete all questions
  fastify.delete('/api/questions', async (request, reply) => {
    try {
      await prisma.question.deleteMany();
      await prisma.studyStats.updateMany({
        data: {
          totalStudyTime: 0,
          lastStudyDate: null,
          studyStreak: 0,
        },
      });
      return { success: true };
    } catch (error) {
      fastify.log.error(error);
      reply.code(500).send({ error: 'Failed to delete all questions' });
    }
  });

  // ==================== FLASHCARDS ====================

  // GET /api/flashcards - List all flashcards
  fastify.get('/api/flashcards', async (request, reply) => {
    try {
      const flashcards = await prisma.flashcard.findMany({
        orderBy: { createdAt: 'desc' },
      });
      return flashcards;
    } catch (error) {
      fastify.log.error(error);
      reply.code(500).send({ error: 'Failed to fetch flashcards' });
    }
  });

  // POST /api/flashcards - Create new flashcard
  fastify.post('/api/flashcards', async (request, reply) => {
    try {
      const data = { ...request.body };
      if (data.nextReviewDate && typeof data.nextReviewDate === 'string') {
        data.nextReviewDate = new Date(data.nextReviewDate);
      }
      if (data.lastReviewed && typeof data.lastReviewed === 'string') {
        data.lastReviewed = new Date(data.lastReviewed);
      }
      delete data.id;
      
      const flashcard = await prisma.flashcard.create({
        data,
      });
      return flashcard;
    } catch (error) {
      fastify.log.error(error);
      reply.code(500).send({ error: 'Failed to create flashcard', details: error.message });
    }
  });

  // POST /api/flashcards/bulk - Create multiple flashcards
  fastify.post('/api/flashcards/bulk', async (request, reply) => {
    try {
      const result = await prisma.flashcard.createMany({
        data: request.body,
        skipDuplicates: true,
      });
      return result;
    } catch (error) {
      fastify.log.error(error);
      reply.code(500).send({ error: 'Failed to create flashcards' });
    }
  });

  // PUT /api/flashcards/:id - Update flashcard
  fastify.put('/api/flashcards/:id', async (request, reply) => {
    try {
      const data = { ...request.body };
      if (data.nextReviewDate && typeof data.nextReviewDate === 'string') {
        data.nextReviewDate = new Date(data.nextReviewDate);
      }
      if (data.lastReviewed && typeof data.lastReviewed === 'string') {
        data.lastReviewed = new Date(data.lastReviewed);
      }
      delete data.id;
      
      const flashcard = await prisma.flashcard.update({
        where: { id: request.params.id },
        data,
      });
      return flashcard;
    } catch (error) {
      fastify.log.error(error);
      reply.code(500).send({ error: 'Failed to update flashcard', details: error.message });
    }
  });

  // DELETE /api/flashcards/:id - Delete flashcard
  fastify.delete('/api/flashcards/:id', async (request, reply) => {
    try {
      await prisma.flashcard.delete({
        where: { id: request.params.id },
      });
      return { success: true };
    } catch (error) {
      fastify.log.error(error);
      reply.code(500).send({ error: 'Failed to delete flashcard' });
    }
  });

  // DELETE /api/flashcards - Delete all flashcards
  fastify.delete('/api/flashcards', async (request, reply) => {
    try {
      await prisma.flashcard.deleteMany();
      return { success: true };
    } catch (error) {
      fastify.log.error(error);
      reply.code(500).send({ error: 'Failed to delete all flashcards' });
    }
  });

  // ==================== FLASHCARD ACTIVITY ====================

  // GET /api/flashcard-activity - Get flashcard activity
  fastify.get('/api/flashcard-activity', async (request, reply) => {
    try {
      const activities = await prisma.flashcardActivity.findMany({
        orderBy: { date: 'desc' },
      });
      
      const activityMap = {};
      activities.forEach(activity => {
        const dateKey = activity.date.toISOString().split('T')[0];
        activityMap[dateKey] = activity.count;
      });
      
      return activityMap;
    } catch (error) {
      fastify.log.error(error);
      reply.code(500).send({ error: 'Failed to fetch flashcard activity' });
    }
  });

  // POST /api/flashcard-activity - Create flashcard activity
  fastify.post('/api/flashcard-activity', async (request, reply) => {
    try {
      const { date } = request.body;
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
      
      return activity;
    } catch (error) {
      fastify.log.error(error);
      reply.code(500).send({ error: 'Failed to create flashcard activity' });
    }
  });

  // ==================== STUDY STATS ====================

  // GET /api/study-stats - Get study stats
  fastify.get('/api/study-stats', async (request, reply) => {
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
      
      return stats;
    } catch (error) {
      fastify.log.error(error);
      reply.code(500).send({ error: 'Failed to fetch study stats' });
    }
  });

  // PUT /api/study-stats - Update study stats
  fastify.put('/api/study-stats', async (request, reply) => {
    try {
      let stats = await prisma.studyStats.findFirst();
      
      if (!stats) {
        stats = await prisma.studyStats.create({
          data: request.body,
        });
      } else {
        stats = await prisma.studyStats.update({
          where: { id: stats.id },
          data: request.body,
        });
      }
      
      return stats;
    } catch (error) {
      fastify.log.error(error);
      reply.code(500).send({ error: 'Failed to update study stats' });
    }
  });

  // ==================== AI QUESTION EXTRACTION ====================

  // POST /api/transcribe-text - Transcribe and clean text using AI
  fastify.post('/api/transcribe-text', async (request, reply) => {
    try {
      const { text } = request.body;
      
      if (!text || typeof text !== 'string') {
        return reply.code(400).send({ error: 'Texto é obrigatório' });
      }

      if (!process.env.OPENAI_API_KEY) {
        return { transcribedText: text };
      }

      fastify.log.info('Transcrevendo e limpando texto com IA...');
      fastify.log.info(`Tamanho original: ${text.length} caracteres`);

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
          fastify.log.info(`Chunk ${i + 1}/${chunks.length} transcrito`);
        } catch (error) {
          fastify.log.error(`Erro ao transcrever chunk ${i + 1}:`, error);
          transcribedChunks.push(chunk);
        }
      }

      const transcribedText = transcribedChunks.join('\n\n');
      fastify.log.info(`Tamanho transcrito: ${transcribedText.length} caracteres`);

      return { transcribedText };
    } catch (error) {
      fastify.log.error('Erro ao transcrever texto:', error);
      return { transcribedText: request.body.text };
    }
  });

  // Schema for question extraction
  const questionSchema = z.object({
    number: z.number().nullable().describe('Número da questão quando identificável'),
    enunciado: z.string().min(10).describe('Texto limpo do enunciado da questão, sem alternativas e sem ruídos'),
    options: z.array(z.string().min(1)).min(0).max(5).describe('Array com as alternativas extraídas'),
    correctAnswer: z.enum(['A', 'B', 'C', 'D', 'E']).nullable().describe('Letra da resposta correta ou null'),
    needsReview: z.boolean().describe('true se a questão precisa revisão'),
  });

  const questionsExtractionSchema = z.object({
    questions: z.array(questionSchema).describe('Array de questões extraídas e estruturadas'),
  });

  // POST /api/extract-questions - Extract questions using AI
  fastify.post('/api/extract-questions', async (request, reply) => {
    fastify.log.info('/api/extract-questions chamada');
    try {
      const { text, defaults } = request.body;
      fastify.log.info(`Texto recebido: ${text?.length || 0} caracteres`);
      
      // Quick test: if text contains a) b) c), process directly
      if (text && text.includes('a)') && text.includes('b)') && text.includes('c)')) {
        fastify.log.info('Detectado padrão a) b) c) - processando diretamente');
        
        const questionBlocks = text.split(/(?=\*\*\d+\.|\d+\.)/g).filter(block => block.trim().length > 0);
        fastify.log.info(`Encontrados ${questionBlocks.length} blocos de questão`);
        
        const extractedQuestions = [];
        
        for (const block of questionBlocks) {
          if (block.includes('a)') && block.includes('b)')) {
            const options = extractOptionsFromRawText(block);
            if (options.length >= 2) {
              const numberMatch = block.match(/(?:\*\*)?(\d+)[\.\)]/);
              const questionNumber = numberMatch ? parseInt(numberMatch[1]) : null;
              
              let questionText = block;
              options.forEach((opt, idx) => {
                const letter = String.fromCharCode(97 + idx);
                questionText = questionText.replace(new RegExp(`${letter}\\)\\s*${opt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'gi'), '');
              });
              
              questionText = questionText
                .replace(/\*\*/g, '')
                .replace(/^\d+[\.\)]\s*/, '')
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
            }
          }
        }
        
        if (extractedQuestions.length > 0) {
          fastify.log.info(`Total de ${extractedQuestions.length} questão(ões) extraída(s) diretamente`);
          return { questions: extractedQuestions };
        }
      }
      
      if (!text || typeof text !== 'string') {
        return reply.code(400).send({ error: 'Texto é obrigatório' });
      }

      if (!process.env.OPENAI_API_KEY) {
        fastify.log.warn('OPENAI_API_KEY não configurada. Retornando vazio para usar fallback no frontend.');
        return { questions: [] };
      }

      fastify.log.info('Processando texto com IA...');
      
      // Split text into chunks
      const maxChunkSize = 12000;
      const chunks = [];
      
      if (text.length <= maxChunkSize) {
        chunks.push(text);
      } else {
        const questionBoundaries = [...text.matchAll(/(?:^|\n)\s*(\d+)[\.\)]\s*/g)];
        
        if (questionBoundaries.length > 1) {
          let currentChunk = '';
          let lastIndex = 0;
          
          for (let i = 0; i < questionBoundaries.length; i++) {
            const boundary = questionBoundaries[i];
            const nextBoundary = questionBoundaries[i + 1];
            
            const endIndex = nextBoundary ? nextBoundary.index : text.length;
            const questionText = text.substring(lastIndex, endIndex);
            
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
          for (let i = 0; i < text.length; i += maxChunkSize) {
            chunks.push(text.slice(i, i + maxChunkSize));
          }
        }
      }

      fastify.log.info(`Dividido em ${chunks.length} chunk(s)`);

      const allQuestions = [];

      for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex++) {
        const chunk = chunks[chunkIndex];
        
        const systemPrompt = `Você é um parser especializado em transformar TEXTO extraído de provas em JSON estruturado de questões.

FORMATO ESPECÍFICO DAS QUESTÕES:
⭐ ENUNCIADOS: Geralmente estão em NEGRITO, MAIÚSCULO ou formatação destacada
⭐ ALTERNATIVAS: Seguem o padrão a) texto b) texto c) texto d) texto e) (letras MINÚSCULAS)
⭐ NUMERAÇÃO: Questões numeradas como "1.", "2)", "Questão 1", etc.

INSTRUÇÕES GERAIS:
- Entrada: um bloco de texto bruto extraído de PDF/DOCX
- Saída: **apenas JSON válido** com o formato especificado.
- Use temperatura 0. Seja consistente.

REGRAS ESPECÍFICAS:
1. DETECTE o número da questão quando possível
2. ENUNCIADO: Procure por texto em NEGRITO, MAIÚSCULO ou destacado
3. ALTERNATIVAS: Identifique padrões: a) texto b) texto c) texto d) texto e)
4. REMOVA as letras (a), (b), (c) do início do texto das alternativas
5. correctAnswer: se encontrar gabarito, preencha; senão null.
6. needsReview = true quando: não conseguir separar enunciado de alternativas, OU options.length < 2, OU enunciado < 10 caracteres.`;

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
}`;

          try {
            let object = null;
            
            if (hasOpenAIKey) {
              try {
                const result = await generateObject({
                  model: openai('gpt-4o'),
                  schema: questionsExtractionSchema,
                  messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userPrompt }
                  ],
                  temperature: 0,
                  maxTokens: 4000,
                });
                object = result.object;
                fastify.log.info(`IA processou chunk ${chunkIndex + 1}: ${object.questions?.length || 0} questões encontradas`);
              } catch (aiError) {
                fastify.log.warn(`Erro na IA para chunk ${chunkIndex + 1}, usando fallback regex:`, aiError.message);
                object = null;
              }
            }
            
            // Fallback to regex if AI not available or failed
            if (!object || !object.questions || object.questions.length === 0) {
              fastify.log.info(`Usando extração regex para chunk ${chunkIndex + 1}`);
              
              const multipleQuestionsPattern = /(?:^|\n)\s*(?:\*\*)?(\d+)[\.\)]\s*(.+?)(?=(?:^|\n)\s*(?:\*\*)?(\d+)[\.\)]\s*|$)/gis;
              const questionMatches = [...chunk.matchAll(multipleQuestionsPattern)];
              
              if (questionMatches.length > 1) {
                const extractedQuestions = [];
                
                questionMatches.forEach((match) => {
                  const questionNumber = parseInt(match[1]);
                  let questionText = match[2].trim();
                  
                  const regexOptions = extractOptionsFromRawText(questionText);
                  
                  if (regexOptions.length >= 2) {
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
              } else {
                const questionMatch = chunk.match(/(?:\*\*)?(\d+)[\.\)]\s*(.+?)$/s);
                let questionText = chunk;
                let questionNumber = null;
                
                if (questionMatch) {
                  questionNumber = parseInt(questionMatch[1]);
                  questionText = questionMatch[2].trim();
                }
                
                const regexOptions = extractOptionsFromRawText(questionText);
                
                if (regexOptions.length >= 2) {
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
                } else {
                  object = {
                    questions: [{
                      number: questionNumber,
                      enunciado: questionText.substring(0, Math.min(questionText.length, 500)),
                      options: [],
                      correctAnswer: null,
                      needsReview: true
                    }]
                  };
                }
              }
            }

        if (object.questions && object.questions.length > 0) {
          const questionsWithDefaults = object.questions.map((q, idx) => {
            let enunciado = q.enunciado && typeof q.enunciado === 'string' 
              ? cleanStringForPostgres(q.enunciado.trim()) 
              : '';
            
            let options = [];
            if (q.options && Array.isArray(q.options)) {
              options = q.options
                .filter(opt => opt && typeof opt === 'string' && opt.trim().length > 0)
                .map(opt => cleanStringForPostgres(opt.trim()));
            }

            if ((q.needsReview || options.length < 2) && enunciado.length > 0) {
              const extractedFromText = extractOptionsFromRawText(enunciado);
              if (extractedFromText.length >= 2) {
                options = extractedFromText.map(opt => cleanStringForPostgres(opt));
                options.forEach(opt => {
                  enunciado = enunciado.replace(new RegExp(`\\s*([A-Ea-e][\\)\\.\\s-]?|\\([A-Ea-e]\\))\\s*${escapeRegExp(opt)}`, 'gi'), '');
                });
                enunciado = enunciado.trim();
              }
            }

            let correctAnswer = q.correctAnswer;
            if (correctAnswer) {
              correctAnswer = String(correctAnswer).trim().toUpperCase();
              if (!/^[A-E]$/.test(correctAnswer)) {
                correctAnswer = null;
              }
            } else {
              correctAnswer = null;
            }

            if (options.length < 2) {
              correctAnswer = null;
            }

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
            const isValid = q.text && q.text.length >= 10;
            if (!isValid) {
              fastify.log.warn('Questão filtrada (enunciado insuficiente)');
            }
            return isValid;
          });

          allQuestions.push(...questionsWithDefaults);
          fastify.log.info(`Chunk ${chunkIndex + 1}/${chunks.length}: ${questionsWithDefaults.length} questão(ões) extraída(s)`);
        } else {
          fastify.log.warn(`Chunk ${chunkIndex + 1}/${chunks.length}: Nenhuma questão encontrada`);
        }
      } catch (error) {
        fastify.log.error(`Erro ao processar chunk ${chunkIndex + 1}:`, error);
      }
    }

    fastify.log.info(`Total: ${allQuestions.length} questão(ões) extraída(s)`);

    if (allQuestions.length === 0) {
      fastify.log.info('Nenhuma questão extraída com IA. O frontend usará o método de fallback.');
    }

    return { questions: allQuestions };
  } catch (error) {
    fastify.log.error('Erro ao extrair questões:', error);
    return { questions: [] };
  }
  });

  // POST /api/identify-answers - Identify correct answers using AI
  fastify.post('/api/identify-answers', async (request, reply) => {
    try {
      const { questions } = request.body;
      
      if (!questions || !Array.isArray(questions) || questions.length === 0) {
        return reply.code(400).send({ error: 'Array de questões é obrigatório' });
      }

      if (!process.env.OPENAI_API_KEY) {
        fastify.log.warn('OPENAI_API_KEY não configurada. Não é possível identificar respostas automaticamente.');
        return { questions: questions };
      }

      fastify.log.info(`Identificando respostas para ${questions.length} questão(ões)...`);

      const questionsWithAnswers = [];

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
                fastify.log.info(`Questão ${questionNum}: Resposta identificada como ${identified.correctAnswer.toUpperCase()}`);
              } else {
                questionsWithAnswers.push(question);
                fastify.log.warn(`Questão ${questionNum}: Não foi possível identificar resposta`);
              }
            });
          } else {
            batch.forEach(q => questionsWithAnswers.push(q));
          }
        } catch (error) {
          fastify.log.error(`Erro ao processar lote ${Math.floor(i / batchSize) + 1}:`, error);
          batch.forEach(q => questionsWithAnswers.push(q));
        }
      }

      fastify.log.info(`Processamento concluído: ${questionsWithAnswers.filter(q => q.correctAnswer).length} de ${questions.length} questões com resposta identificada`);

      return { questions: questionsWithAnswers };
    } catch (error) {
      fastify.log.error('Erro ao identificar respostas:', error);
      return { questions: request.body.questions || [] };
    }
  });

  // POST /api/extract-questions-from-image - Extract questions from JPEG image using AI Vision
  fastify.post('/api/extract-questions-from-image', async (request, reply) => {
    try {
      const { image, defaults } = request.body;
      
      if (!image || typeof image !== 'string') {
        return reply.code(400).send({ error: 'Imagem em base64 é obrigatória' });
      }

      if (!process.env.OPENAI_API_KEY) {
        fastify.log.warn('OPENAI_API_KEY não configurada. Não é possível processar imagens.');
        return reply.code(500).send({ 
          error: 'OPENAI_API_KEY não configurada',
          message: 'Configure a variável de ambiente OPENAI_API_KEY para usar processamento de imagens'
        });
      }

      fastify.log.info('Processando imagem com IA de visão...');

      const systemPrompt = `Você é um especialista em extrair questões de múltipla escolha de imagens de provas e exercícios.

Sua tarefa é analisar a imagem fornecida e extrair TODAS as questões de múltipla escolha presentes, identificando:
1. O número da questão (se visível)
2. O enunciado completo da questão
3. Todas as alternativas (A, B, C, D, E) com seus textos completos
4. A resposta correta (se indicada na imagem, como gabarito ou marcação)

INSTRUÇÕES:
- Extraia TODAS as questões visíveis na imagem
- Preserve o texto exato das alternativas
- Se houver múltiplas questões na imagem, extraia todas
- Se a resposta correta estiver marcada ou indicada, identifique-a
- Seja preciso e completo na extração do texto`;

      const userPrompt = `Analise esta imagem de uma prova ou exercício e extraia todas as questões de múltipla escolha presentes.

Formato esperado:
- Para cada questão, extraia o número (se visível), o enunciado completo e todas as alternativas (A, B, C, D, E)
- Se a resposta correta estiver indicada na imagem, identifique-a
- Retorne um JSON válido com todas as questões encontradas`;

      try {
        const { object } = await generateObject({
          model: openai('gpt-4o'),
          schema: questionsExtractionSchema,
          messages: [
            { role: 'system', content: systemPrompt },
            { 
              role: 'user', 
              content: [
                { type: 'text', text: userPrompt },
                { 
                  type: 'image', 
                  image: image,
                  mimeType: 'image/jpeg'
                }
              ]
            }
          ],
          temperature: 0.1,
          maxTokens: 4000,
        });

        if (!object || !object.questions || object.questions.length === 0) {
          fastify.log.warn('Nenhuma questão encontrada na imagem');
          return { questions: [] };
        }

        // Converter questões do formato da IA para o formato do banco de dados
        const questions = object.questions.map((q) => {
          const question = {
            text: q.enunciado || '',
            options: q.options || [],
            correctAnswer: q.correctAnswer ? q.correctAnswer.toUpperCase() : null,
            subject: defaults?.subject || null,
            year: defaults?.year || null,
            source: defaults?.source || null,
            difficulty: null,
            attempts: 0,
            correct: 0,
            lastAttemptCorrect: null,
          };

          // Validar correctAnswer
          if (question.correctAnswer && !/^[A-E]$/.test(question.correctAnswer)) {
            question.correctAnswer = null;
          }

          // Se não há alternativas suficientes, remover correctAnswer
          if (question.correctAnswer && question.options.length < 2) {
            question.correctAnswer = null;
          }

          return question;
        }).filter(q => q.text && q.text.length >= 10);

        fastify.log.info(`${questions.length} questão(ões) extraída(s) da imagem`);

        return { questions };
      } catch (error) {
        fastify.log.error('Erro ao processar imagem com IA:', error);
        return reply.code(500).send({ 
          error: 'Erro ao processar imagem',
          message: error.message || 'Erro desconhecido ao processar a imagem'
        });
      }
    } catch (error) {
      fastify.log.error('Erro ao extrair questões da imagem:', error);
      return reply.code(500).send({ 
        error: 'Erro ao processar requisição',
        message: error.message || 'Erro desconhecido'
      });
    }
  });

  return fastify;
}

const start = async () => {
  try {
    const app = await build();
    
    const PORT = process.env.PORT || 3001;
    const HOST = process.env.HOST || '0.0.0.0';
    
    await app.listen({ port: PORT, host: HOST });
    
    fastify.log.info(`🚀 Fastify server running on http://${HOST}:${PORT}`);
    fastify.log.info(`📡 API endpoints available at http://${HOST}:${PORT}/api`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

// Start server
start();
