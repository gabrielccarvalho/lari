# 📚 Banco de Questões

Web app em React para gerenciar um banco de questões de provas com filtros inteligentes e importação de PDF.

## 🚀 Funcionalidades

- ✅ Gerenciamento completo de questões
- 🔍 Filtros por assunto e ano
- 📄 Importação de questões via PDF
- ➕ Adição manual de questões
- 💾 Armazenamento local (localStorage)
- 🎨 Interface moderna e responsiva

## 📦 Instalação

```bash
npm install
```

## 🏃 Executar

```bash
npm run dev
```

Acesse http://localhost:5173

## 🛠️ Tecnologias

- React 18
- Vite
- PDF.js (parsing de PDF)
- CSS moderno

## 📖 Como Usar

### Adicionar Questões Manualmente
1. Clique em "Adicionar Questão"
2. Preencha o formulário
3. Clique em "Adicionar Questão"

### Importar de PDF
1. Clique em "Importar PDF"
2. Defina o assunto e ano padrão
3. Selecione o arquivo PDF
4. Clique em "Importar Questões"

### Filtrar Questões
- Clique nos chips de assunto ou ano para filtrar
- Use "Limpar Filtros" para remover todos os filtros

### Gerenciar Questões
- Clique no "✕" para excluir uma questão
- Use "Limpar Tudo" para remover todas as questões

## 📝 Formato de Dados

Cada questão possui:
- **text**: Enunciado da questão
- **subject**: Assunto/matéria
- **year**: Ano da prova
- **options**: Array de alternativas (opcional)
- **answer**: Resposta correta (opcional)

## 🎯 Parser de PDF

O sistema tenta identificar automaticamente:
- Questões numeradas (1., 01), Questão 1, etc)
- Alternativas (a), b), A), B), etc)
- Estrutura de texto

Se o padrão não for reconhecido, o texto é dividido em parágrafos para facilitar a edição manual.

