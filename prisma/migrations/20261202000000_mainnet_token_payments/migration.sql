ALTER TABLE "PaymentIntent" ADD COLUMN "network" TEXT NOT NULL DEFAULT 'devnet';
ALTER TABLE "PaymentIntent" ADD COLUMN "payer" TEXT;
ALTER TABLE "PaymentIntent" ADD COLUMN "sourceMint" TEXT;
ALTER TABLE "PaymentIntent" ADD COLUMN "sourceAmount" BIGINT;
ALTER TABLE "PaymentIntent" ADD COLUMN "quoteExpiresAt" TIMESTAMP(3);
ALTER TABLE "PaymentIntent" ADD COLUMN "messageHash" TEXT;
