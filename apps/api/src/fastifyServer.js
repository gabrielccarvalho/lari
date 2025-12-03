import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import cors from '@fastify/cors';
import { registerUploadRoutes } from './uploadRoutes.js';

const fastify = Fastify({
  logger: true
});

// Registrar plugins
async function build() {
  // CORS
  await fastify.register(cors, {
    origin: true,
    credentials: true
  });

  // Multipart para upload de arquivos
  await fastify.register(multipart, {
    limits: {
      fileSize: 50 * 1024 * 1024 // 50MB
    }
  });

  // Registrar rotas de upload
  await registerUploadRoutes(fastify);

  return fastify;
}

const start = async () => {
  try {
    const app = await build();
    
    const PORT = process.env.PORT || 3001;
    const HOST = process.env.HOST || '0.0.0.0';
    
    await app.listen({ port: PORT, host: HOST });
    
    console.log(`🚀 Fastify server running on http://${HOST}:${PORT}`);
    console.log(`📡 Upload endpoint: http://${HOST}:${PORT}/api/upload-questions`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

// Iniciar servidor
start();

