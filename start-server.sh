#!/bin/bash

# Script para iniciar o servidor backend

echo "🚀 Iniciando servidor backend..."

# Verificar se o .env existe
if [ ! -f .env ]; then
  echo "📝 Criando arquivo .env..."
  echo 'DATABASE_URL="postgresql://lari_user:lari_password@localhost:5432/lari_db?schema=public"' > .env
fi

# Verificar se o PostgreSQL está rodando
if ! docker-compose ps | grep -q "Up"; then
  echo "🐘 Iniciando PostgreSQL..."
  docker-compose up -d
  sleep 3
fi

# Verificar se o Prisma Client foi gerado
if [ ! -d "node_modules/.prisma/client" ]; then
  echo "🔧 Gerando Prisma Client..."
  npm run db:generate
fi

# Iniciar servidor
echo "✅ Iniciando servidor na porta 3001..."
node server/index.js

