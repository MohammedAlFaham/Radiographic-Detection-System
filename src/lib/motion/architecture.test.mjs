import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const css = fs.readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
const hero = fs.readFileSync(new URL("../../components/home/HeroOrganCanvas.tsx", import.meta.url), "utf8");
const magnetic = fs.readFileSync(new URL("../../components/motion/MagneticCTA.tsx", import.meta.url), "utf8");
const effects = fs.readFileSync(new URL("../../components/motion/MotionEffects.tsx", import.meta.url), "utf8");
const appProviders = fs.readFileSync(new URL("../../components/providers/AppProviders.tsx", import.meta.url), "utf8");

test("shared motion duration and easing tokens are consistent", () => {
  assert.match(css, /--ease-out:\s*cubic-bezier\(0\.22, 1, 0\.36, 1\)/);
  assert.match(css, /--motion-micro:\s*180ms/);
  assert.match(css, /--motion-panel:\s*280ms/);
});

test("interactive controls receive high-contrast focus outlines and touch active states", () => {
  assert.match(css, /:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--ring\)[^}]*outline-offset:\s*2px/s);
  assert.match(css, /:active\s*\{\s*transform:\s*scale\(0\.985\)/);
  assert.match(css, /button:not\(:disabled\):focus-visible\s*\{[^}]*transform:\s*scale\(1\.03\)/s);
  assert.match(css, /\.nf-motion-card:focus-within\s*\{[^}]*border-color:\s*var\(--primary\)/s);
  assert.match(css, /@media \(max-width: 768px\)/);
  assert.match(css, /\.nf-stage-control[\s\S]*width:\s*44px[\s\S]*height:\s*44px/);
});

test("magnetic translation is capped to six pixels and disabled for touch and reduced motion", () => {
  assert.match(magnetic, /Math\.max\(-6, Math\.min\(6,/);
  assert.match(magnetic, /\(hover: none\), \(pointer: coarse\), \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /@media \(hover: none\), \(pointer: coarse\)/);
});

test("scroll reveals cover sections and cards, unobserve once, and show focused items", () => {
  assert.match(effects, /new IntersectionObserver/);
  assert.match(effects, /main section/);
  assert.match(effects, /class\*="rounded-"/);
  assert.match(effects, /revealObserver\?\.unobserve\(entry\.target\)/);
  assert.match(effects, /focusin/);
  assert.match(effects, /prefers-reduced-motion: reduce/);
});

test("motion effects are mounted globally for all interfaces", () => {
  assert.match(appProviders, /<MotionEffects\s*\/>/);
});

test("hero canvas uses DPR, procedural shapes, mutation observer, visibility pause and cleanup", () => {
  assert.match(hero, /devicePixelRatio/);
  assert.match(hero, /makeOrganTargets/);
  assert.match(hero, /new MutationObserver/);
  assert.match(hero, /new IntersectionObserver/);
  assert.match(hero, /ResizeObserver/);
  assert.match(hero, /window.addEventListener\(\"blur\"/);
  assert.match(hero, /visibilitychange/);
  assert.match(hero, /cancelAnimationFrame/);
  assert.match(hero, /1800/);
  assert.match(hero, /7000/);
  assert.match(hero, /drawStaticBrain/);
  assert.match(hero, /aria-label={`Switch to/);
  assert.match(hero, /aria-pressed=/);
  assert.match(hero, /aria-disabled=/);
  assert.match(hero, /POINTER_RADIUS = 120/);
  assert.match(hero, /POINTER_REPULSION_RADIUS = 60/);
  assert.match(hero, /window.addEventListener\(\"scroll\", updateVisibilityFallback/);
});

test("micro-interactions include navigation underline, image zoom, vote/count feedback, filter highlight and notification shake", () => {
  assert.match(css, /\.nf-nav-link::after/);
  assert.match(css, /\.nf-image-frame:hover svg/);
  assert.match(css, /\.nf-hover-scale:focus-visible/);
  assert.match(css, /nf-vote-bounce/);
  assert.match(css, /nf-count-pop/);
  assert.match(css, /nf-filter-chip:hover::before/);
  assert.match(css, /nf-bell-shake/);
});

test("magnetic motion is used by only the public hero primary CTA", () => {
  const home = fs.readFileSync(new URL("../../components/home/HomePage.tsx", import.meta.url), "utf8");
  const uses = (home.match(/<MagneticCTA/g) ?? []).length;
  assert.equal(uses, 1);
  assert.match(home, /<MagneticCTA href="#try-ai-model"/);
  assert.ok(home.indexOf("<HeroOrganCanvas />") > home.indexOf("{t(\"home.hero.title\")}"), "hero stage controls are after the hero content in keyboard order");
});

test("reveal and canvas animation use transform/opacity or canvas drawing without layout-position animation", () => {
  const motionCss = css.slice(css.indexOf("/* NeuroForge motion architecture"));
  assert.doesNotMatch(motionCss, /transition-property:[^;]*(?:margin|top|left)/);
  assert.match(motionCss, /transform: translateY\(16px\)/);
  assert.match(motionCss, /opacity: 0/);
  assert.match(hero, /className="pointer-events-none absolute inset-0/);
});
