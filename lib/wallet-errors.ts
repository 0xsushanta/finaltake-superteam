export function isWalletRejection(error: unknown): boolean {
  let current = error;

  for (let depth = 0; depth < 3; depth++) {
    if (typeof current === "string") return /user rejected|user denied|declined by user|cancelled by user|canceled by user/i.test(current);
    if (!current || typeof current !== "object") return false;

    const walletError = current as { message?: unknown; code?: unknown; error?: unknown; cause?: unknown };
    if (walletError.code === 4001 || walletError.code === "4001") return true;
    if (typeof walletError.message === "string" && /user rejected|user denied|declined by user|cancelled by user|canceled by user/i.test(walletError.message)) return true;
    current = walletError.error ?? walletError.cause;
  }

  return false;
}
