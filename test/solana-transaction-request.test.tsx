import { expect, test, vi } from "vitest";
import { getCompiledTransactionMessageDecoder, getTransactionDecoder } from "@solana/kit";
import { ASSOCIATED_TOKEN_PROGRAM_ADDRESS, TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";
import { buildRecipientSetupTransaction } from "../lib/solana-payment";

const { simulate, accountLookup } = vi.hoisted(() => ({ simulate: vi.fn(), accountLookup: vi.fn() }));

vi.mock("@solana/kit", async (importOriginal) => {
  const kit = await importOriginal<typeof import("@solana/kit")>();
  return {
    ...kit,
    createSolanaRpc: () => ({
      getLatestBlockhash: () => ({ send: async () => ({ value: { blockhash: "11111111111111111111111111111111", lastValidBlockHeight: BigInt(100) } }) }),
      simulateTransaction: (transaction: string) => {
        simulate(transaction);
        return { send: async () => ({ value: { err: null } }) };
      },
      getAccountInfo: (ata: string) => ({ send: async () => accountLookup(ata) }),
      getFeeForMessage: () => ({ send: async () => ({ value: BigInt(5000) }) }),
      getMinimumBalanceForRentExemption: () => ({ send: async () => BigInt(1488440) }),
    }),
  };
});

test("recipient setup creates both ATAs with the recipient wallet as sole signer", async () => {
  const recipient = "2bfNhoB5c8fspFi3BaCvudNRH79Fvfs2WkjfsG1KH4j8";
  let count = 0;
  accountLookup.mockImplementation(() => {
    count += 1;
    return count === 1
      ? { value: { owner: TOKEN_PROGRAM_ADDRESS, data: { parsed: { info: { owner: recipient, mint: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU", tokenAmount: { decimals: 6 } } } } } }
      : { value: null };
  });
  const result = await buildRecipientSetupTransaction({ rpcUrl: "https://solana-devnet.g.alchemy.com/v2/test", recipient, mints: { USDC: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU", USDT: "DXQwBNGgyQ2BzGWxEriJPVmXYFQBsQbXvfvfSNTaJkL6" } });
  expect(result.accounts.map((account) => account.ready)).toEqual([true, false]);
  expect(result.simulation).toBe("succeeded");
  expect(result.feeLamports).toBe("5000");
  expect(result.rentLamports).toBe("1488440");
  const transaction = getTransactionDecoder().decode(Uint8Array.from(Buffer.from(result.transaction, "base64")));
  const message = getCompiledTransactionMessageDecoder().decode(transaction.messageBytes);
  if (message.version !== 0) throw new Error("Expected wallet-compatible v0 transaction");
  expect(message.instructions).toHaveLength(2);
  expect(message.header.numSignerAccounts).toBe(1);
  expect(message.staticAccounts[0]).toBe(recipient);
  expect(message.staticAccounts).toContain(ASSOCIATED_TOKEN_PROGRAM_ADDRESS);
  expect(message.staticAccounts).toContain(result.accounts[0].ata);
  expect(message.staticAccounts).toContain(result.accounts[1].ata);
});
