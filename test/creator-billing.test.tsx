import { beforeEach, expect, test, vi } from "vitest";
import { creatorBilling, DUSDT_DEVNET_MINT, paymentConfig, TRIAL_MS, USDC_DEVNET_MINT } from "../lib/creator-billing";

const { findUser, findPayment } = vi.hoisted(() => ({
  findUser: vi.fn(),
  findPayment: vi.fn(),
}));

vi.mock("@/lib/database", () => ({
  prisma: {
    user: { findUniqueOrThrow: findUser },
    paymentIntent: { findFirst: findPayment },
  },
}));

beforeEach(() => {
  findUser.mockReset();
  findPayment.mockReset();
});

test("a new Google account gets trial access without a payment record", async () => {
  const createdAt = new Date(Date.now() - 24 * 60 * 60 * 1000);
  findUser.mockResolvedValue({ createdAt });
  findPayment.mockResolvedValue(null);

  const billing = await creatorBilling("new-creator");

  expect(billing.active).toBe(true);
  expect(billing.paidAt).toBeNull();
  expect(billing.accessUntil.getTime()).toBe(createdAt.getTime() + TRIAL_MS);
  expect(findPayment).toHaveBeenCalledWith(
    expect.objectContaining({ where: { userId: "new-creator", paidAt: { not: null } } }),
  );
});

test("billing reports the latest confirmed payment and its coverage end", async () => {
  const paidAt = new Date("2026-12-01T12:00:00Z");
  const coverageEndsAt = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);
  findUser.mockResolvedValue({ createdAt: new Date("2026-11-01T00:00:00Z") });
  findPayment.mockResolvedValue({ paidAt, coverageEndsAt });

  const billing = await creatorBilling("paid-creator");

  expect(billing.paidAt).toBe(paidAt);
  expect(billing.accessUntil).toBe(coverageEndsAt);
  expect(findPayment).toHaveBeenCalledWith(expect.objectContaining({ select: { coverageEndsAt: true, paidAt: true } }));
});

test("checkout accepts only the two configured devnet mints", () => {
  vi.stubEnv("SOLANA_PAYMENT_RECIPIENT", "2bfNhoB5c8fspFi3BaCvudNRH79Fvfs2WkjfsG1KH4j8");
  vi.stubEnv("SOLANA_DEVNET_RPC_URL", "https://solana-devnet.g.alchemy.com/v2/test-key");
  vi.stubEnv("SOLANA_DEVNET_USDT_MINT", DUSDT_DEVNET_MINT);
  expect(paymentConfig().mints).toEqual({ USDC: USDC_DEVNET_MINT, USDT: DUSDT_DEVNET_MINT });
  vi.stubEnv("SOLANA_DEVNET_USDT_MINT", USDC_DEVNET_MINT);
  expect(paymentConfig).toThrow("must be Umbra dUSDT");
  vi.unstubAllEnvs();
});
