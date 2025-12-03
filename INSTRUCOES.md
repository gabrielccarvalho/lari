# 🚀 Instruções para Iniciar o Projeto

## Passo a Passo

### 1. Instalar Dependências
```bash
npm install
```

### 2. Criar arquivo .env
O arquivo `.env` já deve existir, mas se não existir, crie com:
```
DATABASE_URL="postgresql://lari_user:lari_password@localhost:5432/lari_db?schema=public"
```

### 3. Iniciar PostgreSQL (Docker)
```bash
docker-compose up -d
```

### 4. Configurar Banco de Dados
```bash
# Gerar Prisma Client
npm run db:generate

# Aplicar schema ao banco
npm run db:push
```

### 5. Iniciar Servidor Backend
Em um terminal:
```bash
npm run dev:server
```

### 6. Iniciar Frontend
Em outro terminal:
```bash
npm run dev
```

## ✅ Verificar se está funcionando

- Backend: http://localhost:3001
- Frontend: http://localhost:5173
- Prisma Studio: `npm run db:studio`

## 🔧 Troubleshooting

### Erro "Failed to fetch"
- Certifique-se de que o servidor backend está rodando na porta 3001
- Verifique se o PostgreSQL está rodando: `docker-compose ps`
- Verifique se o arquivo `.env` existe e tem a `DATABASE_URL` correta

### Erro de conexão com banco
- Verifique se o PostgreSQL está rodando: `docker-compose ps`
- Se não estiver, inicie: `docker-compose up -d`
- Verifique a `DATABASE_URL` no arquivo `.env`

