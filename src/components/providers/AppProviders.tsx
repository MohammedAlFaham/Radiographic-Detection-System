"use client";

import type { ReactNode } from "react";
import { LanguageProvider } from "./LanguageProvider";
import { ThemeProvider } from "./ThemeProvider";
import { MotionEffects } from "@/components/motion/MotionEffects";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <LanguageProvider>
        {children}
        <MotionEffects />
      </LanguageProvider>
    </ThemeProvider>
  );
}
