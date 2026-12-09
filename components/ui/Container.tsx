import type { ReactNode } from "react";

type LayoutProps = {
  children: ReactNode;
  className?: string;
  id?: string;
};

export function Container({ children, className = "", id }: LayoutProps) {
  return (
    <div id={id} className={`mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10 ${className}`}>
      {children}
    </div>
  );
}

export function Section({ children, className = "", id }: LayoutProps) {
  return (
    <section id={id} className={`py-20 sm:py-24 lg:py-32 ${className}`}>
      {children}
    </section>
  );
}
