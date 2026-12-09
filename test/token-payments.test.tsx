/** @vitest-environment node */
import { afterEach, expect, test, vi } from "vitest";
import { Keypair, SystemInstruction, SystemProgram, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import { ineligibility, mainnetConfig, signedMessageHash, solanaPayTransfer } from "../lib/token-payments";

afterEach(() => vi.unstubAllEnvs());

test("mainnet checkout uses the public RPC when no dedicated endpoint is configured", () => {
  vi.stubEnv("SOLANA_MAINNET_RPC_URL", "");
  vi.stubEnv("SOLANA_PAYMENT_RECIPIENT", "2bfNhoB5c8fspFi3BaCvudNRH79Fvfs2WkjfsG1KH4j8");
  expect(mainnetConfig().rpcUrl).toBe("https://api.mainnet-beta.solana.com");
});

const market = () => ({ mint: "mint", name: "Token", symbol: "TOK", image: null, price: "1", reserve: "100000", volume24h: "20000", change24h: "2", lastTrade: Math.floor(Date.now() / 1000), organicScore: 55, verified: true, mintAuthority: null, freezeAuthority: null, topHoldersPercentage: 20, decimals: 6 });

test("moderate token policy gives a specific reason for each unavailable market signal", () => {
  const balance = BigInt(10_000_000);
  const fees = BigInt(5_000_000);
  expect(ineligibility(market(), balance, 6, fees)).toEqual([]);
  expect(ineligibility({ ...market(), reserve: "100" }, balance, 6, fees)).toContain("Liquidity is below $25,000");
  expect(ineligibility({ ...market(), volume24h: "100" }, balance, 6, fees)).toContain("24 hour trading volume is below $5,000");
  expect(ineligibility({ ...market(), change24h: "45" }, balance, 6, fees)).toContain("24 hour price movement is too high or unavailable");
  expect(ineligibility({ ...market(), organicScore: 12 }, balance, 6, fees)).toContain("Jupiter organic score is too low or unavailable");
  expect(ineligibility({ ...market(), verified: false, freezeAuthority: "authority" }, balance, 6, fees)).toContain("Unverified token has unsafe or unknown authority or holder concentration");
  expect(ineligibility(market(), BigInt(1_000_000), 6, fees)).toContain("Balance does not cover $5 plus swap costs");
  expect(ineligibility(market(), balance, 6, BigInt(0))).toContain("Keep at least 0.003 SOL for network fees and account rent");
});

test("signed transaction message hash changes when payment instruction changes", () => {
  const payer = Keypair.generate();
  const recipient = Keypair.generate().publicKey;
  const blockhash = Keypair.generate().publicKey.toBase58();
  const make = (lamports: number) => {
    const message = new TransactionMessage({ payerKey: payer.publicKey, recentBlockhash: blockhash, instructions: [SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: recipient, lamports })] }).compileToV0Message();
    const tx = new VersionedTransaction(message);
    tx.sign([payer]);
    return Buffer.from(tx.serialize()).toString("base64");
  };
  expect(signedMessageHash(make(1000)).hash).not.toBe(signedMessageHash(make(2000)).hash);
  const unsigned = new VersionedTransaction(new TransactionMessage({ payerKey: payer.publicKey, recentBlockhash: blockhash, instructions: [] }).compileToV0Message());
  expect(() => signedMessageHash(Buffer.from(unsigned.serialize()).toString("base64"))).toThrow("Transaction is not signed");
});

test("atomic payment transfer includes a unique Solana Pay reference account", () => {
  const payer = Keypair.generate().publicKey.toBase58();
  const recipient = Keypair.generate().publicKey.toBase58();
  const reference = Keypair.generate().publicKey.toBase58();
  const transfer = solanaPayTransfer(payer, recipient, reference, BigInt(25_000_000));
  expect(transfer.keys.map((key) => key.pubkey.toBase58())).toEqual([payer, recipient, reference]);
  expect(transfer.keys[2]).toMatchObject({ isSigner: false, isWritable: false });
  expect(SystemInstruction.decodeTransfer(transfer).lamports).toBe(BigInt(25_000_000));
});
