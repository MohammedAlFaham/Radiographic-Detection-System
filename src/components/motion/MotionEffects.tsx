"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const CANDIDATE_SELECTOR = [
  "main section",
  "main article",
  'main [class*="rounded-"][class*="border"][class*="bg-card"]',
  'main [class*="rounded-"][class*="border"][class*="bg-surface-subtle"]',
  "main [data-motion-card]",
].join(",");

export function MotionEffects() {
  const pathname = usePathname();

  useEffect(() => {
    const main = document.querySelector("main");
    if (!main) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let revealObserver: IntersectionObserver | null = null;
    let mutationObserver: MutationObserver | null = null;
    let revealIndex = 0;

    const revealImmediately = (element: Element) => {
      element.classList.remove("nf-reveal-pending");
      element.classList.add("nf-reveal-visible");
      element.setAttribute("data-reveal-complete", "true");
    };

    const registerCandidate = (element: Element) => {
      if (element.hasAttribute("data-reveal-complete") || element.hasAttribute("data-reveal-registered")) return;
      element.setAttribute("data-reveal-registered", "true");
      element.classList.add("nf-motion-card");
      if (motionQuery.matches || !("IntersectionObserver" in window)) {
        revealImmediately(element);
        return;
      }

      const delay = Math.min(revealIndex % 5, 4) * 42;
      revealIndex += 1;
      (element as HTMLElement).style.setProperty("--nf-reveal-delay", `${delay}ms`);
      element.classList.add("nf-reveal-pending");
      revealObserver?.observe(element);
    };

    const registerTree = (node: ParentNode) => {
      if (node instanceof Element && node.matches(CANDIDATE_SELECTOR)) registerCandidate(node);
      node.querySelectorAll(CANDIDATE_SELECTOR).forEach(registerCandidate);
    };

    if (!motionQuery.matches && "IntersectionObserver" in window) {
      revealObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.remove("nf-reveal-pending");
          entry.target.classList.add("nf-reveal-visible");
          entry.target.setAttribute("data-reveal-complete", "true");
          revealObserver?.unobserve(entry.target);
        }
      }, { threshold: 0.08, rootMargin: "0px 0px -32px 0px" });
    }

    registerTree(main);

    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const pending = target.closest(".nf-reveal-pending");
      if (!pending) return;
      revealImmediately(pending);
      revealObserver?.unobserve(pending);
    };
    main.addEventListener("focusin", onFocusIn);

    mutationObserver = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element) registerTree(node);
        }
      }
    });
    mutationObserver.observe(main, { childList: true, subtree: true });

    const onMotionPreferenceChange = (event: MediaQueryListEvent) => {
      if (!event.matches) return;
      main.querySelectorAll(".nf-reveal-pending").forEach(revealImmediately);
      revealObserver?.disconnect();
      revealObserver = null;
    };
    motionQuery.addEventListener("change", onMotionPreferenceChange);

    return () => {
      main.querySelectorAll(".nf-reveal-pending").forEach(revealImmediately);
      main.removeEventListener("focusin", onFocusIn);
      revealObserver?.disconnect();
      mutationObserver?.disconnect();
      motionQuery.removeEventListener("change", onMotionPreferenceChange);
    };
  }, [pathname]);

  return null;
}
