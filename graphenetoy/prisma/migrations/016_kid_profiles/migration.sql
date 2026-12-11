-- Kids' play profiles on the account page (ADR-028).

-- CreateTable
CREATE TABLE "KidProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "birthDate" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KidProfile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "KidProfile_userId_createdAt_idx" ON "KidProfile"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "KidProfile" ADD CONSTRAINT "KidProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
