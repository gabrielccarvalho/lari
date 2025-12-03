# Turborepo Monorepo Migration

This project has been migrated from a single Vite application with embedded Fastify backend to a Turborepo monorepo using pnpm.

## Structure

```
/
├── apps/
│   ├── web/          # Vite frontend application
│   │   ├── src/       # React components and utilities
│   │   ├── index.html
│   │   ├── vite.config.js
│   │   └── package.json
│   └── api/           # Fastify backend application
│       ├── src/       # API routes and server code
│       ├── prisma/    # Prisma schema and migrations
│       └── package.json
├── packages/          # Shared packages (empty for now)
├── package.json       # Root package.json with Turborepo
├── pnpm-workspace.yaml
├── turbo.json
└── .gitignore
```

## Getting Started

### Prerequisites

- Node.js >= 18.0.0
- pnpm >= 8.0.0

### Installation

1. Install pnpm globally (if not already installed):
```bash
npm install -g pnpm
```

2. Install dependencies:
```bash
pnpm install
```

3. Generate Prisma client:
```bash
cd apps/api
pnpm db:generate
```

4. Set up environment variables:
   - Create `apps/api/.env` with your database connection:
   ```bash
   DATABASE_URL="postgresql://lari_user:lari_password@localhost:5432/lari_db?schema=public"
   PORT=3001
   HOST=0.0.0.0
   ```
   - If you have an OpenAI API key, add it:
   ```bash
   OPENAI_API_KEY="your-api-key-here"
   ```

5. Start the database (if using Docker):
```bash
docker-compose up -d
```

### Development

Run both frontend and backend in development mode:
```bash
pnpm dev
```

Run only frontend:
```bash
turbo run dev --filter=web
```

Run only backend:
```bash
turbo run dev --filter=api
```

### Building

Build all apps:
```bash
pnpm build
```

Build specific app:
```bash
turbo run build --filter=web
turbo run build --filter=api
```

### Database Commands

All Prisma commands should be run from the `apps/api` directory:

```bash
cd apps/api
pnpm db:generate  # Generate Prisma client
pnpm db:push       # Push schema to database
pnpm db:migrate    # Run migrations
pnpm db:studio     # Open Prisma Studio
```

## Configuration

### Environment Variables

Create `.env` files in the appropriate directories:

- `apps/api/.env` - Backend environment variables (DATABASE_URL, OPENAI_API_KEY, etc.)
- `apps/web/.env` - Frontend environment variables (VITE_API_URL, etc.)

### API URL

The frontend is configured to connect to the backend at `http://localhost:3001` by default. This can be overridden with the `VITE_API_URL` environment variable.

## Changes Made

1. **Package Manager**: Migrated from npm to pnpm
2. **Monorepo Structure**: Separated frontend and backend into distinct apps
3. **Backend Consolidation**: Merged Express routes into Fastify server
4. **Turborepo**: Added Turborepo for task orchestration and caching
5. **Prisma**: Moved Prisma to the API package

## Ports

- Frontend (Vite): `http://localhost:5173` (default Vite port)
- Backend (Fastify): `http://localhost:3001` (configurable via PORT env var)

## Troubleshooting

### Prisma Client Not Found

If you get errors about Prisma client not being found:
```bash
cd apps/api
pnpm db:generate
```

### Port Already in Use

If port 3001 is already in use, set the PORT environment variable:
```bash
PORT=3002 pnpm dev --filter=api
```

### CORS Issues

The Fastify server is configured to allow all origins in development. For production, update the CORS configuration in `apps/api/src/index.js`.

