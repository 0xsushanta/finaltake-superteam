"use client";

import { useEffect, useRef } from "react";
import { createQR } from "@solana/pay";

export default function SolanaPayQR({ url }: { url: string }) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    createQR(url, 264, "#ffffff", "#0b0b0d").append(element);
    return () => { element.replaceChildren(); };
  }, [url]);

  return <div ref={container} role="img" aria-label="Scan with a Solana devnet wallet to pay" className="rounded-xl bg-white p-2" />;
}
