import React from "react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
}

const VARIANT_CLASSES: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary:
    "bg-[#9E3B28] hover:bg-[#7F2F22] text-white border border-transparent shadow-sm",
  secondary:
    "bg-[#3B1A14] hover:bg-[#4E241D] text-white border border-transparent shadow-sm",
  outline:
    "bg-white hover:bg-[#F8F6F3] text-[#3B1A14] border border-[#E6DCD4]",
  danger:
    "bg-[#C83838] hover:bg-[#a92b2b] text-white border border-transparent shadow-sm",
  ghost:
    "bg-transparent hover:bg-[#F3ECE6] text-[#3B1A14] border border-transparent",
};

const SIZE_CLASSES: Record<NonNullable<ButtonProps["size"]>, string> = {
  sm: "px-3 py-1.5 text-sm rounded-lg",
  md: "px-4 py-2.5 text-[15px] rounded-xl",
  lg: "px-6 py-3 text-base rounded-xl",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

