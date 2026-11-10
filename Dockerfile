FROM node:20-alpine

WORKDIR /app
RUN corepack enable && corepack prepare pnpm@latest --activate
COPY package.json pnpm-lock.yaml prisma.config.ts ./
COPY prisma ./prisma/
RUN DATABASE_URI="postgresql://dummy:dummy@localhost:5432/dummy" pnpm install --frozen-lockfile --config.dangerously-allow-all-builds=true && DATABASE_URI="postgresql://dummy:dummy@localhost:5432/dummy" pnpm prisma generate
COPY tsconfig.json ./
COPY src ./src/
EXPOSE 3000 
CMD ["pnpm","tsx","src/server.ts"]