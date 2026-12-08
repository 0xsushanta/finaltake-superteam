ALTER TABLE "ProjectInvitation" ADD COLUMN IF NOT EXISTS "invitedEmail" TEXT;
CREATE INDEX "ProjectInvitation_invitedEmail_idx" ON "ProjectInvitation"("invitedEmail");
