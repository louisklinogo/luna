import type {
  AnchorHTMLAttributes,
  ComponentProps,
  ComponentType,
  ReactNode,
  Ref,
} from "react";
import {
  Button as UiButton,
  buttonVariants,
} from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "medium" | "small" | "xs";
type IconComponent = ComponentType<{
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
}>;

export interface ButtonProps
  extends Omit<ComponentProps<typeof UiButton>, "children" | "variant" | "size"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
  leadingIcon?: IconComponent;
  trailingIcon?: IconComponent;
  children?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

export interface ButtonLinkProps
  extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "children"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
  leadingIcon?: IconComponent;
  trailingIcon?: IconComponent;
  children?: ReactNode;
  ref?: Ref<HTMLAnchorElement>;
}

const variants = {
  primary: "default",
  secondary: "outline",
  ghost: "ghost",
  danger: "destructive",
} as const;

const sizes = {
  medium: "default",
  small: "sm",
  xs: "xs",
} as const;

function iconSize(size: ButtonSize) {
  if (size === "xs") return "icon-xs";
  if (size === "small") return "icon-sm";
  return "icon";
}

function ButtonContent({
  Leading,
  Trailing,
  children,
  iconOnly,
}: {
  Leading?: IconComponent;
  Trailing?: IconComponent;
  children?: ReactNode;
  iconOnly: boolean;
}) {
  return (
    <>
      {Leading && <Leading aria-hidden data-icon={!iconOnly ? "inline-start" : undefined} />}
      {!iconOnly && children}
      {!iconOnly && Trailing && <Trailing aria-hidden data-icon="inline-end" />}
    </>
  );
}

export function Button({
  variant = "primary",
  size = "medium",
  iconOnly = false,
  leadingIcon: Leading,
  trailingIcon: Trailing,
  children,
  className,
  type = "button",
  ref,
  ...props
}: ButtonProps) {
  return (
    <UiButton
      ref={ref}
      type={type}
      variant={variants[variant]}
      size={iconOnly ? iconSize(size) : sizes[size]}
      className={className}
      {...props}
    >
      <ButtonContent Leading={Leading} Trailing={Trailing} iconOnly={iconOnly}>
        {children}
      </ButtonContent>
    </UiButton>
  );
}

export function ButtonLink({
  variant = "primary",
  size = "medium",
  iconOnly = false,
  leadingIcon: Leading,
  trailingIcon: Trailing,
  children,
  className,
  ref,
  ...props
}: ButtonLinkProps) {
  return (
    <a
      ref={ref}
      className={cn(
        buttonVariants({
          variant: variants[variant],
          size: iconOnly ? iconSize(size) : sizes[size],
          className,
        }),
      )}
      {...props}
    >
      <ButtonContent Leading={Leading} Trailing={Trailing} iconOnly={iconOnly}>
        {children}
      </ButtonContent>
    </a>
  );
}
