"use client";

import Link from "next/link";
import { useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

type MagneticCTAProps = {
  href: string;
  children: ReactNode;
  className?: string;
};

/** Cursor tracking is deliberately limited to explicitly designated primary CTAs. */
export function MagneticCTA({ href, children, className = "" }: MagneticCTAProps) {
  const linkRef = useRef<HTMLAnchorElement>(null);

  const reset = () => {
    if (linkRef.current) linkRef.current.style.transform = "translate3d(0, 0, 0)";
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLAnchorElement>) => {
    if (event.nativeEvent.pointerType === "touch") return;
    if (window.matchMedia("(hover: none), (pointer: coarse), (prefers-reduced-motion: reduce)").matches) return;
    const element = linkRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const normalizedX = (event.clientX - rect.left - rect.width / 2) / Math.max(1, rect.width / 2);
    const normalizedY = (event.clientY - rect.top - rect.height / 2) / Math.max(1, rect.height / 2);
    const translateX = Math.max(-6, Math.min(6, normalizedX * 6));
    const translateY = Math.max(-6, Math.min(6, normalizedY * 6));
    element.style.transform = `translate3d(${translateX.toFixed(2)}px, ${translateY.toFixed(2)}px, 0)`;
  };

  return (
    <Link
      ref={linkRef}
      href={href}
      className={`nf-magnetic-cta ${className}`.trim()}
      onPointerMove={handlePointerMove}
      onPointerLeave={reset}
      onBlur={reset}
    >
      {children}
    </Link>
  );
}
