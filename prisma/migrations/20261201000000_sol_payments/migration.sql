ALTER TABLE "PaymentIntent" ALTER COLUMN "mint" DROP NOT NULL;
ALTER TABLE "PaymentIntent" ADD COLUMN "amountLamports" BIGINT;
ALTER TABLE "PaymentIntent" ADD COLUMN "usdPerSol" DECIMAL(20,10);
