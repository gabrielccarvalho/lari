import { generateObject } from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';

// Schema para validação de uma questão individual
const questionSchema = z.object({
  text: z.string().describe('O texto completo da questão, sem as alternativas'),
  options: z.array(z.string()).min(2).max(5).describe('Array com as alternativas (A, B, C, D, E)'),
  correctAnswer: z.string().regex(/^[A-E]$/i).nullable().optional().describe('A letra da resposta correta (A, B, C, D ou E). Pode ser null se não houver gabarito.'),
  explanation: z.string().nullable().optional().describe('Explicação opcional da resposta correta'),
});

// Schema para o array de questões
const questionsExtractionSchema = z.object({
  questions: z.array(questionSchema).describe('Array de questões extraídas do texto'),
});

/**
 * Extrai questões de um texto usando LLM com generateObject e Zod
 * @param {string} text - Texto a ser analisado
 * @returns {Promise<Array>} Array de questões extraídas
 */
export async function parseQuestions(text) {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY não configurada');
  }

  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    throw new Error('Texto vazio ou inválido');
  }

  console.log(`📝 Processando texto com ${text.length} caracteres...`);

  // Dividir o texto em chunks se for muito grande (limite de contexto)
  const maxChunkSize = 10000; // ~10k caracteres por chunk
  const chunks = [];
  
  for (let i = 0; i < text.length; i += maxChunkSize) {
    chunks.push(text.slice(i, i + maxChunkSize));
  }

  console.log(`📦 Dividido em ${chunks.length} chunk(s)`);

  const allQuestions = [];

  for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex++) {
    const chunk = chunks[chunkIndex];
    
    const prompt = `Você é um especialista em extrair questões de provas de múltipla escolha de documentos acadêmicos.

Analise cuidadosamente o seguinte texto e extraia TODAS as questões de múltipla escolha que encontrar.

INSTRUÇÕES DETALHADAS:

1. IDENTIFICAÇÃO DE QUESTÕES:
   - Procure por padrões como: "Questão 1", "Q1", "1)", "1.", "1 -", números seguidos de texto
   - Cada questão geralmente começa com um número ou identificador
   - Questões podem estar em parágrafos separados ou na mesma linha

2. EXTRAÇÃO DO TEXTO:
   - Extraia o texto COMPLETO da questão, incluindo todo o enunciado
   - Mantenha a formatação e pontuação original
   - Remova apenas as alternativas do texto principal (elas serão extraídas separadamente)

3. IDENTIFICAÇÃO DE ALTERNATIVAS:
   - Procure por padrões: "A)", "A.", "A -", "(A)", "a)", etc.
   - Alternativas geralmente começam com letras A, B, C, D, E (ou a, b, c, d, e)
   - Cada alternativa deve ser extraída COMPLETA, incluindo todo o texto
   - Normalmente há entre 2 e 5 alternativas por questão
   - Alternativas podem estar em linhas separadas ou na mesma linha

4. RESPOSTA CORRETA:
   - Se encontrar um gabarito (palavras como "GABARITO", "RESPOSTA", "ALTERNATIVA CORRETA"), use-o
   - Procure por padrões como "Questão 1: A", "1-A", "GABARITO: 1-A 2-B 3-C..."
   - Se não encontrar gabarito, deixe como null

5. FORMATO DE SAÍDA:
   - Para cada questão, retorne:
     * text: O texto completo do enunciado (SEM as alternativas)
     * options: Array com todas as alternativas (ex: ["texto da alternativa A", "texto da alternativa B", ...])
     * correctAnswer: A letra da resposta correta (A, B, C, D ou E) ou null
     * explanation: Explicação se houver (opcional)

IMPORTANTE:
- Extraia CADA questão individualmente e completamente
- Não misture questões diferentes
- Mantenha o texto original, apenas remova as alternativas do campo "text"
- Se uma questão não tiver alternativas claras, ainda assim extraia o texto
- Seja preciso na identificação das alternativas

Texto para análise:

${chunk}

${chunkIndex < chunks.length - 1 ? '\n[Nota: Este é um trecho do documento. Continue extraindo questões deste trecho de forma consistente.]' : ''}`;

    try {
      const { object } = await generateObject({
        model: openai('gpt-4o-mini'),
        schema: questionsExtractionSchema,
        prompt: prompt,
        temperature: 0.1,
      });

      if (object.questions && object.questions.length > 0) {
        allQuestions.push(...object.questions);
        console.log(`✅ Chunk ${chunkIndex + 1}/${chunks.length}: ${object.questions.length} questão(ões) extraída(s)`);
      }
    } catch (error) {
      console.error(`❌ Erro ao processar chunk ${chunkIndex + 1}:`, error);
      // Continua processando outros chunks mesmo se um falhar
    }
  }

  console.log(`🎉 Total: ${allQuestions.length} questão(ões) extraída(s)`);

  return allQuestions;
}

