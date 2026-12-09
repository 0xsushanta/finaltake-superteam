import { afterEach, expect, test, vi } from "vitest";
import { GET, POST } from "../app/api/billing/intents/route";

const recipient = "2bfNhoB5c8fspFi3BaCvudNRH79Fvfs2WkjfsG1KH4j8";
const wallet = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
const reference = "4wBqpZM9xaShe6rZp3YpZKDLCM4Cvn5zHMYc4LqPy6yR";
const mocks = vi.hoisted(() => ({ findFirst: vi.fn(), create: vi.fn(), walletTokens: vi.fn(), verifyMainnet: vi.fn() }));

vi.mock("@/lib/api-auth", () => ({ getSessionOrError: async () => ({ session: { user: { id: "creator-1", role: "YOUTUBER" } }, error: null }) }));
vi.mock("@/lib/database", () => ({ prisma: { paymentIntent: { findFirst: mocks.findFirst, create: mocks.create } } }));
vi.mock("@/lib/sol-price", () => ({ quoteSol: async () => ({ amountLamports: BigInt(25_000_000), usdPerSol: "200" }) }));
vi.mock("@/lib/creator-billing", async (original) => ({ ...await original<typeof import("@/lib/creator-billing")>(), newReference: () => reference, paymentConfig: () => ({ recipient, rpcUrl: "https://devnet.test", mints: { USDC: "", USDT: "" } }) }));
vi.mock("@/lib/solana-payment", () => ({ solPaymentUrl: () => "solana:recipient", paymentUrl: () => "solana:recipient" }));
vi.mock("@/lib/token-payments", () => ({ mainnetConfig: () => ({ recipient, rpcUrl: "https://mainnet.test", connection: {} }), verifyMainnet: mocks.verifyMainnet, walletTokens: mocks.walletTokens }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true }), rateLimitResponse: () => Response.json({ error: "limited" }, { status: 429 }) }));

afterEach(() => vi.clearAllMocks());

test("mainnet native SOL creates an intent without a Jupiter source mint", async () => {
  mocks.create.mockImplementation(async ({ data }) => ({ id: "payment-1", ...data }));
  const response = await POST(new Request("https://finaltake.test/api/billing/intents", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: "SOL", network: "mainnet", wallet }) }));
  expect(response.status).toBe(201);
  expect(mocks.create.mock.calls[0][0].data).toMatchObject({ network: "mainnet", payer: wallet, sourceMint: null, amountLamports: BigInt(25_000_000) });
  expect(mocks.walletTokens).not.toHaveBeenCalled();
  expect(mocks.verifyMainnet).toHaveBeenCalledTimes(1);
});

test("mainnet payment cannot use the receiving wallet as payer", async () => {
  const response = await POST(new Request("https://finaltake.test/api/billing/intents", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: "SOL", network: "mainnet", wallet: recipient }) }));
  expect(response.status).toBe(400);
  expect((await response.json()).error).toMatch(/different from the payment recipient/);
  expect(mocks.create).not.toHaveBeenCalled();
});

test("intent recovery keeps devnet SOL and mainnet native SOL separate", async () => {
  mocks.findFirst.mockResolvedValue(null);
  const devnet = await GET(new Request("https://finaltake.test/api/billing/intents"));
  expect(devnet.status).toBe(200);
  expect(mocks.findFirst.mock.calls[0][0].where).toMatchObject({ network: "devnet", sourceMint: null });

  const mainnet = await GET(new Request(`https://finaltake.test/api/billing/intents?network=mainnet&wallet=${wallet}`));
  expect(mainnet.status).toBe(200);
  expect(mocks.findFirst.mock.calls[1][0].where).toMatchObject({ network: "mainnet", payer: wallet, sourceMint: null });
});
