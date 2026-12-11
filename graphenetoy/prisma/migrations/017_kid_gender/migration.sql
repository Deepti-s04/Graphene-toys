-- Kid profile gender for the landing-page characters (ADR-029).

-- CreateEnum
CREATE TYPE "KidGender" AS ENUM ('GIRL', 'BOY', 'UNSPECIFIED');

-- AlterTable
ALTER TABLE "KidProfile" ADD COLUMN     "gender" "KidGender" NOT NULL DEFAULT 'UNSPECIFIED';
