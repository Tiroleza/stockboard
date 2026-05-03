-- Align the database with the current auth-related Prisma schema.

ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'SESSION_REVOKE_ALL';

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "notif_email_login" BOOLEAN NOT NULL DEFAULT false;
