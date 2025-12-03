# Banco de Questões - Lari

Aplicação web para gerenciamento de questões e flashcards com algoritmo SM-2 de repetição espaçada.

## 🚀 Setup

### Pré-requisitos
- Node.js 18+
- Docker e Docker Compose
- npm ou yarn

### Instalação

1. **Instalar dependências:**
```bash
npm install
```

2. **Iniciar PostgreSQL no Docker:**
```bash
docker-compose up -d
```

3. **Configurar variáveis de ambiente:**
```bash
# Criar arquivo .env na raiz do projeto
touch .env

# Adicionar as seguintes variáveis:
DATABASE_URL="postgresql://lari_user:lari_password@localhost:5432/lari_db?schema=public"
OPENAI_API_KEY="sua-chave-api-openai-aqui"  # Opcional, mas recomendado para extração de questões
```

4. **Configurar Prisma:**
```bash
# Gerar cliente Prisma
npm run db:generate

# Criar banco de dados e aplicar schema
npm run db:push
```

5. **Iniciar servidor backend:**
```bash
npm run dev:server
```

6. **Em outro terminal, iniciar frontend:**
```bash
npm run dev
```

A aplicação estará disponível em:
- Frontend: http://localhost:5173
- Backend API: http://localhost:3001
- Prisma Studio: `npm run db:studio`

## 📁 Estrutura do Projeto

```
lari/
├── prisma/
│   └── schema.prisma      # Schema do banco de dados
├── server/
│   └── index.js           # API Express
├── src/
│   ├── components/         # Componentes React
│   ├── utils/
│   │   ├── api.js         # Funções de API
│   │   ├── pdfParser.js   # Parser de PDF
│   │   ├── docxParser.js  # Parser de DOCX
│   │   └── sm2Algorithm.js # Algoritmo SM-2
│   └── App.jsx            # Componente principal
├── docker-compose.yml     # Configuração Docker
└── package.json
```

## 🗄️ Banco de Dados

O banco de dados PostgreSQL contém as seguintes tabelas:

- **Question**: Questões do banco
- **Flashcard**: Flashcards com algoritmo SM-2
- **FlashcardActivity**: Atividade diária de flashcards
- **StudyStats**: Estatísticas de estudo (tempo, streak)

## 🔧 Scripts Disponíveis

- `npm run dev` - Inicia frontend em modo desenvolvimento
- `npm run server` - Inicia servidor backend
- `npm run dev:server` - Inicia servidor com watch mode
- `npm run db:generate` - Gera cliente Prisma
- `npm run db:push` - Aplica schema ao banco
- `npm run db:migrate` - Cria migration
- `npm run db:studio` - Abre Prisma Studio

## 📝 Variáveis de Ambiente

Crie um arquivo `.env` na raiz do projeto:

```
DATABASE_URL="postgresql://lari_user:lari_password@localhost:5432/lari_db?schema=public"
VITE_API_URL="http://localhost:3001"
OPENAI_API_KEY="sua-chave-api-openai-aqui"  # Opcional, mas recomendado para extração inteligente de questões
```

### 🤖 Configuração da API OpenAI (Recomendado)

Para usar a extração inteligente de questões com IA:

1. Obtenha uma API key em [OpenAI Platform](https://platform.openai.com/api-keys)
2. Adicione `OPENAI_API_KEY` no arquivo `.env`
3. A extração de questões de PDF/DOCX usará IA automaticamente

**Nota:** Se a API key não estiver configurada, o sistema usará um método de fallback baseado em regex, que pode ser menos preciso.
