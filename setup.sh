#!/bin/bash

echo "🚀 Configurando projeto Lari..."

# Instalar dependências
echo "📦 Instalando dependências..."
npm install

# Iniciar PostgreSQL
echo "🐘 Iniciando PostgreSQL no Docker..."
docker-compose up -d

# Aguardar PostgreSQL estar pronto
echo "⏳ Aguardando PostgreSQL estar pronto..."
sleep 5

# Gerar cliente Prisma
echo "🔧 Gerando cliente Prisma..."
npm run db:generate

# Aplicar schema
echo "📊 Aplicando schema ao banco de dados..."
npm run db:push

echo "✅ Setup completo!"
echo ""
echo "Para iniciar:"
echo "  - Backend: npm run dev:server"
echo "  - Frontend: npm run dev"
echo "  - Prisma Studio: npm run db:studio"

