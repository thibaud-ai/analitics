import "./load-env";

import { AppRole, PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { createProjectWithTemplate, ensureDefaultOrganization } from "../src/server/projects/create-project";

const prisma = new PrismaClient();

/** Mot de passe commun pour tous les comptes de démo (changer en prod). */
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "TestDemo2025!";

async function main() {
  if (!process.env.DATABASE_URL?.trim()) {
    console.error(
      "Connexion base absente. Dans .env.local : SUPABASE_DB_PASSWORD (mot de passe PostgreSQL, Settings → Database) + NEXT_PUBLIC_SUPABASE_URL, ou DATABASE_URL. Puis : npm run db:push && npm run db:seed",
    );
    process.exit(1);
  }

  const org = await ensureDefaultOrganization();

  const users: {
    email: string;
    firstName: string;
    lastName: string;
    appRole: AppRole;
    orgRole: "OWNER" | "ADMIN" | "MEMBER";
  }[] = [
    {
      email: "admin@buildtracker.demo",
      firstName: "Super",
      lastName: "Admin",
      appRole: "SUPER_ADMIN",
      orgRole: "OWNER",
    },
    {
      email: "charge@buildtracker.demo",
      firstName: "Chargé",
      lastName: "Affaires",
      appRole: "CHARGE_AFFAIRES",
      orgRole: "MEMBER",
    },
    {
      email: "compta@buildtracker.demo",
      firstName: "Comptable",
      lastName: "Démo",
      appRole: "COMPTABLE",
      orgRole: "MEMBER",
    },
    {
      email: "franck.sousa.dev@gmail.com",
      firstName: "Franck",
      lastName: "Sousa",
      appRole: "SUPER_ADMIN",
      orgRole: "ADMIN",
    },
  ];

  const passwordHash = await hashPassword(DEMO_PASSWORD);

  for (const u of users) {
    const display = `${u.firstName} ${u.lastName}`.trim();
    const user = await prisma.user.upsert({
      where: { email: u.email },
      create: {
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        name: display,
        appRole: u.appRole,
        passwordHash,
      },
      update: {
        firstName: u.firstName,
        lastName: u.lastName,
        name: display,
        appRole: u.appRole,
        passwordHash,
      },
    });

    await prisma.organizationMember.upsert({
      where: {
        organizationId_userId: { organizationId: org.id, userId: user.id },
      },
      create: {
        organizationId: org.id,
        userId: user.id,
        role: u.orgRole,
      },
      update: { role: u.orgRole },
    });
  }

  const projectCount = await prisma.project.count();
  if (projectCount === 0) {
    await createProjectWithTemplate({
      name: "Résidence Les Chênes — démo",
      clientName: "SCI Immobilier Démo",
      startDateIso: "2025-01-15",
      forecastMonthCount: 12,
      monthlyClientBillingEuro: 45_000,
      additionalWorksEuro: 75_000,
      totalMarketEuro: 1_500_000,
      startingAdvanceEuro: 150_000,
    });
    console.log("Chantier de démo créé (template Résidence Chevin).");
  } else {
    console.log(`Base déjà peuplée (${projectCount} chantier(s)), pas de nouveau chantier.`);
  }

  console.log("");
  console.log("Comptes de test (mot de passe identique) :");
  console.log(`  ${DEMO_PASSWORD}`);
  for (const u of users) {
    console.log(`  • ${u.email} (${u.appRole})`);
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
