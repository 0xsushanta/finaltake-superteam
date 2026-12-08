DROP INDEX "Comment_projectId_idx";

CREATE INDEX "Comment_projectId_createdAt_id_idx" ON "Comment"("projectId", "createdAt", "id");
