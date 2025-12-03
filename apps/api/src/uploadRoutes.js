import { extractPdfText } from './pdfExtractor.js';
import { extractDocxText } from './docxExtractor.js';
import { parseQuestions } from './questionParser.js';

/**
 * Registra as rotas de upload no Fastify
 * @param {FastifyInstance} fastify - Instância do Fastify
 */
export async function registerUploadRoutes(fastify) {
  // Rota para upload e extração de questões
  fastify.post('/api/upload-questions', async (request, reply) => {
    try {
      // Verificar se há arquivo no upload
      const data = await request.file();
      
      if (!data) {
        return reply.status(400).send({ 
          error: 'Nenhum arquivo enviado',
          message: 'Por favor, envie um arquivo PDF ou DOCX'
        });
      }

      const { filename, mimetype, buffer } = data;
      
      console.log(`📤 Recebendo arquivo: ${filename} (${mimetype})`);

      // Validar tipo de arquivo
      const isPDF = mimetype === 'application/pdf' || filename.toLowerCase().endsWith('.pdf');
      const isDOCX = mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || 
                     filename.toLowerCase().endsWith('.docx');

      if (!isPDF && !isDOCX) {
        return reply.status(400).send({ 
          error: 'Formato não suportado',
          message: 'Apenas arquivos PDF e DOCX são suportados'
        });
      }

      // Extrair texto do arquivo
      let text = '';
      if (isPDF) {
        console.log('📄 Extraindo texto do PDF...');
        text = await extractPdfText(buffer);
      } else {
        console.log('📝 Extraindo texto do DOCX...');
        text = await extractDocxText(buffer);
      }

      console.log(`✅ Texto extraído: ${text.length} caracteres`);

      // Verificar se há API key do OpenAI
      if (!process.env.OPENAI_API_KEY) {
        return reply.status(500).send({ 
          error: 'OPENAI_API_KEY não configurada',
          message: 'Configure a variável de ambiente OPENAI_API_KEY para usar a extração com IA'
        });
      }

      // Extrair questões usando LLM
      console.log('🤖 Extraindo questões com IA...');
      const questions = await parseQuestions(text);

      if (questions.length === 0) {
        return reply.status(200).send({ 
          questions: [],
          message: 'Nenhuma questão foi encontrada no arquivo'
        });
      }

      console.log(`✅ ${questions.length} questão(ões) extraída(s) com sucesso`);

      return reply.status(200).send({
        questions: questions,
        count: questions.length,
        message: `${questions.length} questão(ões) extraída(s) com sucesso`
      });

    } catch (error) {
      console.error('❌ Erro ao processar upload:', error);
      return reply.status(500).send({ 
        error: 'Erro ao processar arquivo',
        message: error.message || 'Erro desconhecido ao processar o arquivo'
      });
    }
  });
}

