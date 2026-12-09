import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  ReactNode,
} from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button as UiButton } from "@ui-sdk/react/button";

type Variant = "primary" | "accent" | "secondary" | "outline" | "ghost";
type Size = "sm" | "md" | "lg";

type SharedProps = {
  children: ReactNode;
  className?: string;
  fullWidth?: boolean;
  loading?: boolean;
  size?: Size;
  variant?: Variant;
};

type ButtonProps = SharedProps & ButtonHTMLAttributes<HTMLButtonElement>;
type LinkProps = SharedProps &
  AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

const lightPrimaryClasses =
  "border-white bg-white text-canvas hover:border-[#f5f5f6] hover:bg-[#f5f5f6] focus-visible:ring-brand";

const variantClasses: Record<Variant, string> = {
  primary: lightPrimaryClasses,
  accent: lightPrimaryClasses,
  secondary:
    "border-stroke bg-surface text-ink hover:border-ink/25 hover:bg-panel focus-visible:ring-ink",
  outline:
    "border-ink/20 bg-transparent text-ink hover:border-brand hover:text-brand focus-visible:ring-brand",
  ghost:
    "border-transparent bg-transparent text-soft-ink hover:bg-panel hover:text-ink focus-visible:ring-ink",
};

const sizeClasses: Record<Size, string> = {
  sm: "h-9 px-4 text-[0.75rem]",
  md: "h-11 px-5 text-[0.8125rem]",
  lg: "h-12 px-6 text-sm",
};

const baseClasses =
  "inline-flex items-center justify-center gap-2 rounded-xl border font-medium tracking-[-0.01em] transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-50";

function isInternalHref(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//");
}

export default function Button(props: ButtonProps | LinkProps) {
  const {
    children,
    className = "",
    fullWidth = false,
    loading = false,
    size = "md",
    variant = "primary",
    ...rest
  } = props;
  const classes = `${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${fullWidth ? "w-full" : ""} ${className}`;

  if ("href" in rest && rest.href) {
    const { href, ...linkRest } =
      rest as AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };
    if (isInternalHref(href) && !linkRest.target) {
      return (
        <Link className={classes} href={href} {...linkRest}>
          {children}
        </Link>
      );
    }
    return (
      <a className={classes} href={href} {...linkRest}>
        {children}
      </a>
    );
  }

  const buttonProps = rest as ButtonHTMLAttributes<HTMLButtonElement>;
  const { onClick, ...uiButtonProps } = buttonProps;
  return (
    <UiButton
      {...uiButtonProps}
      onClick={
        onClick
          ? (event) => onClick(event as React.MouseEvent<HTMLButtonElement>)
          : undefined
      }
      className={classes}
      disabled={loading || buttonProps.disabled}
      type={buttonProps.type ?? "button"}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : children}
    </UiButton>
  );
}
