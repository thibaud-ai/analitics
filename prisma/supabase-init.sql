-- BuildTracker — schéma PostgreSQL aligné sur prisma/schema.prisma
-- Généré via : npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script
-- Usage : Supabase → SQL Editor → coller → Run (base vide), ou préférez `npm run db:push` (voir .env.example : SUPABASE_DB_PASSWORD).

-- CreateEnum
CREATE TYPE "OrganizationRole" AS ENUM ('OWNER', 'ADMIN', 'MEMBER', 'VIEWER');

-- CreateEnum
CREATE TYPE "WorkItemKind" AS ENUM ('PARENT', 'CHILD', 'BILLING_INFO');

-- CreateEnum
CREATE TYPE "DataSource" AS ENUM ('MANUAL', 'IMPORTED', 'CALCULATED');

-- CreateEnum
CREATE TYPE "SyncRunStatus" AS ENUM ('PENDING', 'SUCCESS', 'ERROR');

-- CreateEnum
CREATE TYPE "AppRole" AS ENUM ('SUPER_ADMIN', 'CHARGE_AFFAIRES', 'COMPTABLE');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "firstName" TEXT,
    "lastName" TEXT,
    "imageUrl" TEXT,
    "appRole" "AppRole" NOT NULL DEFAULT 'CHARGE_AFFAIRES',
    "passwordHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Organization" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrganizationMember" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "OrganizationRole" NOT NULL DEFAULT 'MEMBER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrganizationMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "forecastMonthCount" INTEGER NOT NULL,
    "monthlyClientBillingEuro" DECIMAL(18,2) NOT NULL,
    "additionalWorksEuro" DECIMAL(18,2) NOT NULL,
    "totalMarketEuro" DECIMAL(18,2) NOT NULL,
    "startingAdvanceEuro" DECIMAL(18,2) NOT NULL,
    "totalBillableExVatEuro" DECIMAL(18,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectMonth" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "monthIndex" INTEGER NOT NULL,
    "periodStart" DATE NOT NULL,
    "periodLabel" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectMonth_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkItem" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "parentId" TEXT,
    "kind" "WorkItemKind" NOT NULL,
    "title" TEXT NOT NULL,
    "code" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "totalBudgetEuro" DECIMAL(18,2) NOT NULL,
    "activeFromMonthIndex" INTEGER,
    "placeholderNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkItemMonthlyPlan" (
    "id" TEXT NOT NULL,
    "workItemId" TEXT NOT NULL,
    "projectMonthId" TEXT NOT NULL,
    "forecastCompletionPercent" DECIMAL(9,4) NOT NULL,
    "provenance" "DataSource" NOT NULL DEFAULT 'MANUAL',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkItemMonthlyPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkItemMonthlyActual" (
    "id" TEXT NOT NULL,
    "workItemId" TEXT NOT NULL,
    "projectMonthId" TEXT NOT NULL,
    "actualSupplierCostEuro" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "actualClientInvoicedExVatEuro" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "advanceAmortizationEuro" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "acompteStEuro" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "provenance" "DataSource" NOT NULL DEFAULT 'IMPORTED',
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkItemMonthlyActual_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectSyncRun" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "status" "SyncRunStatus" NOT NULL DEFAULT 'PENDING',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "errorMessage" TEXT,
    "rawPayloadJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectSyncRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectSyncSnapshot" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "syncRunId" TEXT NOT NULL,
    "workItemId" TEXT NOT NULL,
    "projectMonthId" TEXT NOT NULL,
    "actualSupplierCostEuro" DECIMAL(18,2) NOT NULL,
    "actualClientInvoicedExVatEuro" DECIMAL(18,2) NOT NULL,
    "advanceAmortizationEuro" DECIMAL(18,2) NOT NULL,
    "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectSyncSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");

-- CreateIndex
CREATE INDEX "PasswordResetToken_userId_idx" ON "PasswordResetToken"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_slug_key" ON "Organization"("slug");

-- CreateIndex
CREATE INDEX "OrganizationMember_userId_idx" ON "OrganizationMember"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "OrganizationMember_organizationId_userId_key" ON "OrganizationMember"("organizationId", "userId");

-- CreateIndex
CREATE INDEX "Project_organizationId_idx" ON "Project"("organizationId");

-- CreateIndex
CREATE INDEX "ProjectMonth_projectId_idx" ON "ProjectMonth"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectMonth_projectId_monthIndex_key" ON "ProjectMonth"("projectId", "monthIndex");

-- CreateIndex
CREATE INDEX "WorkItem_projectId_idx" ON "WorkItem"("projectId");

-- CreateIndex
CREATE INDEX "WorkItem_parentId_idx" ON "WorkItem"("parentId");

-- CreateIndex
CREATE INDEX "WorkItemMonthlyPlan_projectMonthId_idx" ON "WorkItemMonthlyPlan"("projectMonthId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkItemMonthlyPlan_workItemId_projectMonthId_key" ON "WorkItemMonthlyPlan"("workItemId", "projectMonthId");

-- CreateIndex
CREATE INDEX "WorkItemMonthlyActual_projectMonthId_idx" ON "WorkItemMonthlyActual"("projectMonthId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkItemMonthlyActual_workItemId_projectMonthId_key" ON "WorkItemMonthlyActual"("workItemId", "projectMonthId");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectSyncRun_idempotencyKey_key" ON "ProjectSyncRun"("idempotencyKey");

-- CreateIndex
CREATE INDEX "ProjectSyncRun_projectId_startedAt_idx" ON "ProjectSyncRun"("projectId", "startedAt");

-- CreateIndex
CREATE INDEX "ProjectSyncSnapshot_syncRunId_idx" ON "ProjectSyncSnapshot"("syncRunId");

-- CreateIndex
CREATE INDEX "ProjectSyncSnapshot_projectId_capturedAt_idx" ON "ProjectSyncSnapshot"("projectId", "capturedAt");

-- AddForeignKey
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrganizationMember" ADD CONSTRAINT "OrganizationMember_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrganizationMember" ADD CONSTRAINT "OrganizationMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectMonth" ADD CONSTRAINT "ProjectMonth_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkItem" ADD CONSTRAINT "WorkItem_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkItem" ADD CONSTRAINT "WorkItem_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "WorkItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkItemMonthlyPlan" ADD CONSTRAINT "WorkItemMonthlyPlan_workItemId_fkey" FOREIGN KEY ("workItemId") REFERENCES "WorkItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkItemMonthlyPlan" ADD CONSTRAINT "WorkItemMonthlyPlan_projectMonthId_fkey" FOREIGN KEY ("projectMonthId") REFERENCES "ProjectMonth"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkItemMonthlyActual" ADD CONSTRAINT "WorkItemMonthlyActual_workItemId_fkey" FOREIGN KEY ("workItemId") REFERENCES "WorkItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkItemMonthlyActual" ADD CONSTRAINT "WorkItemMonthlyActual_projectMonthId_fkey" FOREIGN KEY ("projectMonthId") REFERENCES "ProjectMonth"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectSyncRun" ADD CONSTRAINT "ProjectSyncRun_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectSyncSnapshot" ADD CONSTRAINT "ProjectSyncSnapshot_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectSyncSnapshot" ADD CONSTRAINT "ProjectSyncSnapshot_syncRunId_fkey" FOREIGN KEY ("syncRunId") REFERENCES "ProjectSyncRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectSyncSnapshot" ADD CONSTRAINT "ProjectSyncSnapshot_workItemId_fkey" FOREIGN KEY ("workItemId") REFERENCES "WorkItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectSyncSnapshot" ADD CONSTRAINT "ProjectSyncSnapshot_projectMonthId_fkey" FOREIGN KEY ("projectMonthId") REFERENCES "ProjectMonth"("id") ON DELETE CASCADE ON UPDATE CASCADE;
