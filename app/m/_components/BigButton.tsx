/**
 * BigButton — CTA grande del mobile (height 56). 3 variantes:
 *  - primary (default): azul de acción (--accion) con --on-accion (SDD-0686, BD-076)
 *  - secondary: fondo elevated, texto ink
 *  - ghost: transparente, texto ink
 *
 * Tap target generoso, font Archivo black, sentence case.
 */

"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost";

const STYLES: Record<Variant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: "var(--accion)", fg: "var(--on-accion)" },
  secondary: {
    bg: "var(--bg-elevated)",
    fg: "var(--ink)",
    border: "1px solid var(--border)",
  },
  ghost: { bg: "transparent", fg: "var(--ink)" },
};

export function BigButton({
  label,
  onClick,
  disabled,
  icon,
  iconRight,
  variant = "primary",
  type = "button",
  href,
  style,
}: {
  label: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
  variant?: Variant;
  type?: "button" | "submit";
  /** Si se indica, se renderiza un enlace (sin anidar un botón dentro de un link). */
  href?: string;
  style?: CSSProperties;
}) {
  const v = STYLES[variant];
  const baseStyle: CSSProperties = {
    width: "100%",
    height: 56,
    background: v.bg,
    color: v.fg,
    border: v.border ?? 0,
    borderRadius: "var(--r-md)",
    font: "800 16px/1 var(--f-sans)",
    letterSpacing: "-0.01em",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    opacity: disabled ? 0.4 : 1,
    cursor: disabled ? "not-allowed" : "pointer",
    transition: "transform var(--dur-fast) var(--ease)",
    textDecoration: "none",
    ...style,
  };
  const content = (
    <>
      {icon}
      {label}
      {iconRight}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        style={baseStyle}
        onTouchStart={(e) => {
          e.currentTarget.style.transform = "scale(0.98)";
        }}
        onTouchEnd={(e) => {
          e.currentTarget.style.transform = "scale(1)";
        }}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      style={baseStyle}
      onTouchStart={(e) => {
        if (disabled) return;
        e.currentTarget.style.transform = "scale(0.98)";
      }}
      onTouchEnd={(e) => {
        e.currentTarget.style.transform = "scale(1)";
      }}
    >
      {content}
    </button>
  );
}
