import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { afterEach, expect, test, vi } from "vitest";
import RecipientSetup from "../components/billing/RecipientSetup";

afterEach(() => vi.unstubAllGlobals());

test("owner sees both ATA states and simulated costs before opening the wallet", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ network: "devnet", recipient: "merchant", setupUrl: "solana:https://example.test/setup", accounts: [{ token: "USDC", mint: "usdc-mint", ata: "usdc-ata", ready: true }, { token: "USDT", mint: "dusdt-mint", ata: "dusdt-ata", ready: false }] }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ simulation: "succeeded", feeLamports: "5000", rentLamports: "1488440" }) });
  vi.stubGlobal("fetch", fetchMock);
  render(<RecipientSetup />);
  await screen.findByText("Needs setup");
  await userEvent.click(screen.getByRole("button", { name: "Simulate account setup" }));
  await screen.findByText("Simulation succeeded");
  expect(screen.getByText(/0\.001488 devnet SOL/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Open recipient wallet" }).getAttribute("href")).toBe("solana:https://example.test/setup");
  expect(fetchMock).toHaveBeenCalledWith("/api/billing/recipient-setup", expect.objectContaining({ body: JSON.stringify({ account: "merchant" }) }));
  await waitFor(() => expect(createAgent().snapshot().filter((entry) => !entry.offPage && entry.component !== "more").every((entry) => Boolean(entry.label))).toBe(true));
});
