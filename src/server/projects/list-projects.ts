import { prisma } from "@/lib/db/prisma";

export async function listProjects() {
  return prisma.project.findMany({
    select: { id: true, name: true, updatedAt: true },
    orderBy: { updatedAt: "desc" },
  });
}
