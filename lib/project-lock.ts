import type { Prisma, ProjectStatus } from "@/lib/database";

export async function lockProject(tx: Prisma.TransactionClient, id: string) {
  const rows = await tx.$queryRaw<Array<{ id: string; status: ProjectStatus }>>`
    SELECT id, status FROM "Project" WHERE id = ${id} FOR UPDATE
  `;
  return rows[0] ?? null;
}
