import { PrismaClient } from "@prisma/client";
import { applyResolvedDatabaseUrl, getResolvedDatabaseUrl } from "./resolve-database-url";

applyResolvedDatabaseUrl();
const databaseUrl = getResolvedDatabaseUrl();

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  __prismaCachedUrl: string | undefined;
};

/** En dev, recharger .env (hot reload) sans redémarrer le serveur : recréer le client si l’URL change. */
if (process.env.NODE_ENV !== "production" && globalForPrisma.prisma) {
  if (globalForPrisma.__prismaCachedUrl !== databaseUrl) {
    void globalForPrisma.prisma.$disconnect().catch(() => {});
    globalForPrisma.prisma = undefined;
  }
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    ...(databaseUrl
      ? {
          datasources: {
            db: { url: databaseUrl },
          },
        }
      : {}),
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.__prismaCachedUrl = databaseUrl;
}
