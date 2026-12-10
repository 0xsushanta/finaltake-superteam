import Link from "next/link";
import Image from "next/image";
import { paymentIntegrations } from "./payment-integrations";

const paymentSteps = [
  {
    number: "01",
    title: "Review the quote",
    detail: "See the SOL amount, network and receiving wallet before you pay.",
  },
  {
    number: "02",
    title: "Approve in your wallet",
    detail: "Your wallet signs the payment. Finaltake cannot sign it for you.",
  },
  {
    number: "03",
    title: "Confirm on Solana",
    detail: "Access starts after Finaltake verifies the finalized transfer.",
  },
];

export default function PaymentStory() {
  return (
    <section id="payments" className="l-section l-payments scroll-mt-24">
      <div className="l-container">
        <div className="l-payment-intro">
          <div>
            <h2 className="l-h2">Your wallet signs. Solana confirms.</h2>
            <p className="l-body-lg">
              Review the amount and recipient before you sign. Finaltake checks
              the finalized transfer on Solana before adding a month of access.
            </p>
            <Link href="/pricing" className="l-link l-link-quiet">
              See payment options
            </Link>
          </div>

          <figure className="l-payment-receipt">
            <div className="l-payment-receipt-head">
              <div>
                <span className="l-payment-caption">Creator access</span>
                <strong className="l-payment-amount">
                  $5 <small>/ month</small>
                </strong>
              </div>
              <span className="l-payment-network">Solana mainnet</span>
            </div>
            <ol className="l-payment-steps">
              {paymentSteps.map((step) => (
                <li key={step.number}>
                  <span className="l-payment-step-number">{step.number}</span>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
            <figcaption className="l-payment-example">
              Payment flow example. No wallet is connected here.
            </figcaption>
          </figure>
        </div>

        <div className="l-payment-details">
          <div className="l-payment-methods">
            <h3>Choose the network and asset</h3>
            <p>
              Mainnet accepts SOL or an eligible token in your wallet. Eligible
              tokens swap to SOL in the same transaction as the payment. Devnet
              SOL is available for testing and has no cash value.
            </p>
          </div>
          <div className="l-payment-services">
            <h3>Powered by</h3>
            <ul>
              {paymentIntegrations.map((service) => (
                <li key={service.name}>
                  <div className="l-payment-service-mark">
                    <Image
                      src={service.lockup ?? "/integrations/solana-lockup.png"}
                      alt={service.name}
                      width={service.lockupWidth || 844}
                      height={service.lockupHeight || 144}
                    />
                  </div>
                  <p>{service.role}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
