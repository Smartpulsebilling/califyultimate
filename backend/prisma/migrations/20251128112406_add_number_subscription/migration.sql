-- CreateEnum
CREATE TYPE "NumberSubscriptionStatus" AS ENUM ('ACTIVE', 'PAST_DUE', 'SUSPENDED', 'CANCELLED');

-- CreateTable
CREATE TABLE "NumberSubscription" (
    "id" TEXT NOT NULL,
    "phoneNumberId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "stripeSubscriptionId" TEXT,
    "stripePriceId" TEXT,
    "status" "NumberSubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "monthlyAmount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "currentPeriodStart" TIMESTAMP(3),
    "currentPeriodEnd" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NumberSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "NumberSubscription_phoneNumberId_key" ON "NumberSubscription"("phoneNumberId");

-- CreateIndex
CREATE UNIQUE INDEX "NumberSubscription_stripeSubscriptionId_key" ON "NumberSubscription"("stripeSubscriptionId");

-- CreateIndex
CREATE INDEX "NumberSubscription_organizationId_idx" ON "NumberSubscription"("organizationId");

-- CreateIndex
CREATE INDEX "NumberSubscription_status_idx" ON "NumberSubscription"("status");

-- CreateIndex
CREATE INDEX "NumberSubscription_stripeSubscriptionId_idx" ON "NumberSubscription"("stripeSubscriptionId");

-- AddForeignKey
ALTER TABLE "NumberSubscription" ADD CONSTRAINT "NumberSubscription_phoneNumberId_fkey" FOREIGN KEY ("phoneNumberId") REFERENCES "PhoneNumber"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NumberSubscription" ADD CONSTRAINT "NumberSubscription_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
