export default function Brand({ large = false }: { large?: boolean }) {
  return (
    <span className={`brand-lockup${large ? " brand-lockup-large" : ""}`}>
      <img src="/finaltake-glyph.svg" alt="" width={28} height={28} />
      <span>finaltake</span>
    </span>
  );
}
