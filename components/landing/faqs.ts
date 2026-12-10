export type Faq = {
  value: string;
  question: string;
  answer: string;
};

export const landingFaqs: Faq[] = [
  {
    value: "trial",
    question: "Is there a free trial?",
    answer:
      "Yes. Creator access is free for five days from signup. After that, one manual Solana payment adds a month of access. You can use mainnet SOL, an eligible wallet token, or devnet SOL for testing. Devnet SOL has no cash value.",
  },
  {
    value: "payment-checks",
    question: "How is a wallet payment checked?",
    answer:
      "You review and sign the payment in your wallet. Finaltake checks the amount and receiving wallet, then waits for a finalized Solana transfer before adding access. Token payments also check the swap route and simulate the combined transaction before signing.",
  },
  {
    value: "editor-password",
    question: "Do editors need my YouTube password?",
    answer:
      "No. The creator connects the YouTube account. Editors work on the project without receiving the channel password, and the creator keeps control of approval and publishing.",
  },
  {
    value: "more-editors",
    question: "Can I work with more than one editor?",
    answer:
      "A project currently has one assigned editor. Shared team workspaces and more flexible permissions are being scoped for the Team plan.",
  },
  {
    value: "after-publish",
    question: "What happens to the video after it publishes?",
    answer:
      "Publishing does not remove the project or the video files. A cleanup flow for finished projects is planned but not available yet.",
  },
  {
    value: "formats",
    question: "Which video formats and upload limits are supported?",
    answer:
      "Videos can be MP4, MOV, WebM or MKV, up to 5 GB per file. Thumbnails can be JPG, PNG or WebP, up to 10 MB per file.",
  },
  {
    value: "self-host",
    question: "Can I reuse the code or self-host Finaltake?",
    answer:
      "The repository is public to inspect. A reuse license and a supported self-hosting guide have not been published yet.",
  },
];

export const pricingFaqs: Faq[] = [
  {
    value: "billing",
    question: "When do I pay?",
    answer:
      "After the five-day trial, pay manually for one month of Creator access. Choose mainnet SOL or an eligible wallet token, or use devnet SOL for testing. Devnet SOL has no cash value. There is no automatic charge.",
  },
  {
    value: "cancel",
    question: "Does the payment renew automatically?",
    answer:
      "No. Each payment adds one month of access. If you do not make another payment, Creator actions pause when access expires.",
  },
  {
    value: "team",
    question: "What does the Team plan include?",
    answer:
      "Team is being scoped for more creators and editors, shared workspaces, and flexible roles. It is not available in beta.",
  },
  {
    value: "limits",
    question: "Are there project or storage limits?",
    answer:
      "There is no plan-based project limit during beta. Videos can be up to 5 GB each, and thumbnails up to 10 MB each. Available storage depends on the deployment.",
  },
];
