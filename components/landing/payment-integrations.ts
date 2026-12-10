export const paymentIntegrations = [
  {
    name: "Solana",
    role: "Finalized payment settlement",
    symbol: "/solana-logomark.png",
    lockup: null,
    lockupWidth: 0,
    lockupHeight: 0,
  },
  {
    name: "CoinGecko",
    role: "SOL prices and token market data",
    lockup: "/integrations/coingecko-lockup.png",
    lockupWidth: 2000,
    lockupHeight: 438,
  },
  {
    name: "Jupiter",
    role: "Routes for eligible token swaps",
    lockup: "/integrations/jupiter-logo.svg",
    lockupWidth: 104,
    lockupHeight: 32,
  },
] as const;
