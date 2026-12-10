"use client";

import { useEffect, useRef, useState } from "react";
import {
  connectionDistanceForWidth,
  cubicEaseInOut,
  makeOrganTargets,
  ORGAN_STAGES,
  particleCountForWidth,
  type CanvasPoint,
  type OrganStage,
} from "@/lib/motion/organ-geometry";

type Particle = CanvasPoint & { vx: number; vy: number };
type Palette = { node: string; edge: string; spotlight: string };
type Phase = "hold" | "morph";

const HOLD_DURATION_MS = 7000;
const MORPH_DURATION_MS = 1800;
const STAGGER_WINDOW_MS = 270;
const POINTER_RADIUS = 120;
const POINTER_REPULSION_RADIUS = 60;
function readPalette(): Palette {
  const styles = getComputedStyle(document.documentElement);
  const node = styles.getPropertyValue("--network-node").trim()
    || styles.getPropertyValue("--primary").trim()
    || styles.color;
  const edge = styles.getPropertyValue("--network-edge").trim()
    || styles.getPropertyValue("--border").trim()
    || styles.color;
  const spotlight = styles.getPropertyValue("--network-spotlight").trim() || "transparent";

  return { node, edge, spotlight };
}

function organLabel(stage: OrganStage): string {
  return stage;
}

export function HeroOrganCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const requestStageRef = useRef<(stage: OrganStage) => void>(() => undefined);
  const [activeStage, setActiveStage] = useState<OrganStage>("BRAIN");
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const layer = layerRef.current;
    const context = canvas?.getContext("2d", { alpha: true });
    if (!canvas || !layer || !context) return;

    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let particles: Particle[] = [];
    let targetStart: CanvasPoint[] = [];
    let targetEnd: CanvasPoint[] = [];
    let targetStage: OrganStage = "BRAIN";
    let currentStage: OrganStage = "BRAIN";
    let phase: Phase = "hold";
    let phaseStart = performance.now();
    let pausedAt: number | null = null;
    let frameId: number | null = null;
    let isIntersecting = true;
    let isPageVisible = !document.hidden;
    let isReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let palette = readPalette();
    let pointer = { x: 0, y: 0, active: false };
    let lastFrameAt = 0;
    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    setReducedMotion(isReducedMotion);

    const canvasSize = () => {
      const rect = layer.getBoundingClientRect();
      const nextWidth = Math.max(1, rect.width);
      const nextHeight = Math.max(1, rect.height);
      const nextRatio = Math.min(window.devicePixelRatio || 1, 2.5);
      const changed = nextWidth !== width || nextHeight !== height || nextRatio !== pixelRatio;
      if (!changed) return;

      width = nextWidth;
      height = nextHeight;
      pixelRatio = nextRatio;
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

      const count = particleCountForWidth(width);
      const resizeStage = phase === "morph" ? targetStage : currentStage;
      currentStage = resizeStage;
      targetStage = resizeStage;
      setActiveStage(resizeStage);
      const targets = makeOrganTargets(resizeStage, count, width, height);
      particles = targets.map((point) => ({ ...point, vx: 0, vy: 0 }));
      targetStart = targets.map((point) => ({ ...point }));
      targetEnd = targets.map((point) => ({ ...point }));
      phase = "hold";
      phaseStart = performance.now();
      if (isReducedMotion) drawStaticBrain();
    };

    const drawStaticBrain = () => {
      if (!width || !height) return;
      context.clearRect(0, 0, width, height);
      const centerX = width * (width < 768 ? 0.72 : 0.77);
      const centerY = height * 0.49;
      const scaleX = Math.max(1, Math.min(width * 0.205, height * 0.45, 310));
      const scaleY = Math.max(1, Math.min(height * 0.42, width * 0.205, 285));

      context.save();
      context.globalAlpha = 0.72;
      context.strokeStyle = palette.node;
      context.lineWidth = 1.8;
      context.beginPath();
      for (const side of [-1, 1]) {
        for (let step = 0; step <= 180; step += 1) {
          const angle = (step / 180) * Math.PI * 2;
          const fold = 1 + 0.055 * Math.sin(angle * 8 + side * 0.3) + 0.025 * Math.cos(angle * 13);
          const x = centerX + (side * 0.43 + Math.cos(angle) * 0.46 * fold) * scaleX;
          const y = centerY + Math.sin(angle) * 0.86 * fold * scaleY;
          if (step === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.closePath();
      }
      context.stroke();

      // Procedural inner gyri curves keep the static fallback recognisable.
      context.globalAlpha = 0.48;
      context.lineWidth = 1.25;
      for (const side of [-1, 1]) {
        for (let fold = 0; fold < 4; fold += 1) {
          const baseY = -0.56 + fold * 0.36;
          context.beginPath();
          for (let step = 0; step <= 48; step += 1) {
            const progress = step / 48;
            const localX = -0.32 + progress * 0.64;
            const wave = Math.sin(progress * Math.PI * (2.2 + fold * 0.15)) * 0.045;
            const x = centerX + (side * 0.43 + localX) * scaleX;
            const y = centerY + (baseY + wave) * scaleY;
            if (step === 0) context.moveTo(x, y);
            else context.lineTo(x, y);
          }
          context.stroke();
        }
      }
      context.globalAlpha = 0.85;
      context.beginPath();
      context.moveTo(centerX, centerY - scaleY * 0.82);
      context.bezierCurveTo(centerX - scaleX * 0.035, centerY - scaleY * 0.28, centerX + scaleX * 0.035, centerY + scaleY * 0.28, centerX, centerY + scaleY * 0.82);
      context.stroke();
      context.restore();
    };

    const draw = (now: number) => {
      if (!width || !height) return;
      context.clearRect(0, 0, width, height);

      if (pointer.active) {
        const spotlight = context.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 230);
        spotlight.addColorStop(0, palette.spotlight);
        spotlight.addColorStop(1, "transparent");
        context.fillStyle = spotlight;
        context.fillRect(0, 0, width, height);
      }

      const elapsed = now - phaseStart;
      if (phase === "hold" && elapsed >= HOLD_DURATION_MS) {
        beginMorph(ORGAN_STAGES[(ORGAN_STAGES.indexOf(currentStage) + 1) % ORGAN_STAGES.length]);
      }

      const morphElapsed = phase === "morph" ? now - phaseStart : MORPH_DURATION_MS;
      const count = particles.length;
      const deltaScale = lastFrameAt ? Math.min(2, Math.max(0.5, (now - lastFrameAt) / 16.67)) : 1;
      lastFrameAt = now;

      for (let index = 0; index < count; index += 1) {
        const particle = particles[index];
        const start = targetStart[index] ?? particle;
        const end = targetEnd[index] ?? start;
        const delay = (index % 19) * (STAGGER_WINDOW_MS / 18);
        const localProgress = phase === "morph"
          ? Math.max(0, Math.min(1, (morphElapsed - delay) / (MORPH_DURATION_MS - delay)))
          : 1;
        const eased = cubicEaseInOut(localProgress);
        const desiredX = start.x + (end.x - start.x) * eased;
        const desiredY = start.y + (end.y - start.y) * eased;

        particle.vx += (desiredX - particle.x) * 0.018 * deltaScale;
        particle.vy += (desiredY - particle.y) * 0.018 * deltaScale;

        if (pointer.active) {
          const dx = particle.x - pointer.x;
          const dy = particle.y - pointer.y;
          const distance = Math.hypot(dx, dy);
          if (distance > 0.01 && distance < POINTER_RADIUS) {
            const influence = (POINTER_RADIUS - distance) / POINTER_RADIUS;
            // Close nodes gently repel; nodes near the edge of the influence ring are softly attracted.
            const direction = distance < POINTER_REPULSION_RADIUS ? 1 : -0.12;
            const strength = influence * 0.5 * direction * deltaScale;
            particle.vx += (dx / distance) * strength;
            particle.vy += (dy / distance) * strength;
          }
        }

        particle.vx *= 0.86;
        particle.vy *= 0.86;
        particle.x += particle.vx * deltaScale;
        particle.y += particle.vy * deltaScale;
      }

      if (phase === "morph" && morphElapsed >= MORPH_DURATION_MS) {
        phase = "hold";
        currentStage = targetStage;
        phaseStart = now;
        targetStart = targetEnd.map((point) => ({ ...point }));
      }

      const connectionDistance = connectionDistanceForWidth(width);
      context.beginPath();
      context.strokeStyle = palette.edge;
      for (let first = 0; first < particles.length; first += 1) {
        const a = particles[first];
        for (let second = first + 1; second < particles.length; second += 1) {
          const b = particles[second];
          const distance = Math.hypot(a.x - b.x, a.y - b.y);
          if (distance < connectionDistance) {
            context.globalAlpha = (1 - distance / connectionDistance) * 0.32;
            context.moveTo(a.x, a.y);
            context.lineTo(b.x, b.y);
          }
        }
      }
      context.stroke();
      context.globalAlpha = 0.9;
      context.fillStyle = palette.node;
      for (const particle of particles) {
        context.beginPath();
        context.arc(particle.x, particle.y, width < 768 ? 1.45 : 1.75, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
    };

    const beginMorph = (stage: OrganStage) => {
      if (isReducedMotion || stage === currentStage && phase === "hold") {
        phase = "hold";
        phaseStart = performance.now();
        return;
      }
      const nextTargets = makeOrganTargets(stage, particles.length || particleCountForWidth(width), width, height);
      targetStart = particles.map((particle) => ({ x: particle.x, y: particle.y }));
      targetEnd = nextTargets;
      targetStage = stage;
      phase = "morph";
      phaseStart = performance.now();
      setActiveStage(stage);
    };

    requestStageRef.current = beginMorph;

    const ensureAnimation = () => {
      if (isReducedMotion || !isIntersecting || !isPageVisible || frameId !== null) return;
      frameId = requestAnimationFrame(animationFrame);
    };

    const pauseAnimation = () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = null;
      if (pausedAt === null) pausedAt = performance.now();
    };

    const animationFrame = (now: number) => {
      frameId = null;
      if (isReducedMotion || !isIntersecting || !isPageVisible) return;
      draw(now);
      ensureAnimation();
    };

    const onPointerMove = (event: PointerEvent) => {
      const rect = layer.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
      pointer = inside
        ? { x: event.clientX - rect.left, y: event.clientY - rect.top, active: true }
        : { ...pointer, active: false };
    };

    const onWindowBlur = () => {
      pointer.active = false;
    };

    const onVisibilityChange = () => {
      isPageVisible = !document.hidden;
      if (isPageVisible && isIntersecting && !isReducedMotion) {
        if (pausedAt !== null) phaseStart += performance.now() - pausedAt;
        pausedAt = null;
        ensureAnimation();
      } else {
        pauseAnimation();
      }
    };

    const onReducedMotionChange = (event: MediaQueryListEvent) => {
      isReducedMotion = event.matches;
      setReducedMotion(event.matches);
      if (isReducedMotion) {
        pauseAnimation();
        currentStage = "BRAIN";
        targetStage = "BRAIN";
        setActiveStage("BRAIN");
        drawStaticBrain();
      } else {
        const targets = makeOrganTargets(currentStage, particleCountForWidth(width), width, height);
        particles = targets.map((point) => ({ ...point, vx: 0, vy: 0 }));
        targetStart = targets.map((point) => ({ ...point }));
        targetEnd = targets.map((point) => ({ ...point }));
        phase = "hold";
        phaseStart = performance.now();
        pausedAt = null;
        ensureAnimation();
      }
    };

    const onThemeMutation = () => {
      palette = readPalette();
      if (isReducedMotion) drawStaticBrain();
    };

    const updateVisibilityFallback = () => {
      if (hasIntersectionObserver) return;
      const rect = layer.getBoundingClientRect();
      isIntersecting = rect.bottom > 0 && rect.top < window.innerHeight;
      if (isIntersecting && !isReducedMotion && isPageVisible) {
        if (pausedAt !== null) phaseStart += performance.now() - pausedAt;
        pausedAt = null;
        ensureAnimation();
      } else {
        pauseAnimation();
      }
    };

    const onWindowResize = () => {
      canvasSize();
      updateVisibilityFallback();
    };

    canvasSize();
    if (isReducedMotion) drawStaticBrain();
    else ensureAnimation();

    let resizeObserver: ResizeObserver | null = null;
    let intersectionObserver: IntersectionObserver | null = null;
    const hasResizeObserver = "ResizeObserver" in window;
    const hasIntersectionObserver = "IntersectionObserver" in window;

    if (hasResizeObserver) {
      resizeObserver = new ResizeObserver(canvasSize);
      resizeObserver.observe(layer);
    }
    // Also watch window resize so moving between displays refreshes the DPR backing store.
    window.addEventListener("resize", onWindowResize, { passive: true });

    if (hasIntersectionObserver) {
      intersectionObserver = new IntersectionObserver((entries) => {
        const entry = entries[0];
        isIntersecting = Boolean(entry?.isIntersecting);
        if (isIntersecting && !isReducedMotion && isPageVisible) {
          if (pausedAt !== null) phaseStart += performance.now() - pausedAt;
          pausedAt = null;
          ensureAnimation();
        } else {
          pauseAnimation();
        }
      }, { threshold: 0.01 });
      intersectionObserver.observe(layer);
    } else {
      window.addEventListener("scroll", updateVisibilityFallback, { passive: true });
      updateVisibilityFallback();
    }

    const themeObserver = new MutationObserver(onThemeMutation);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("blur", onWindowBlur);
    document.addEventListener("visibilitychange", onVisibilityChange);
    reducedMotionQuery.addEventListener("change", onReducedMotionChange);

    return () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      themeObserver.disconnect();
      window.removeEventListener("resize", onWindowResize);
      if (!hasIntersectionObserver) window.removeEventListener("scroll", updateVisibilityFallback);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("blur", onWindowBlur);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      reducedMotionQuery.removeEventListener("change", onReducedMotionChange);
      requestStageRef.current = () => undefined;
    };
  }, []);

  const handleStageClick = (stage: OrganStage) => {
    if (reducedMotion) return;
    requestStageRef.current(stage);
  };

  return (
    <>
      <div ref={layerRef} className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full opacity-55" />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-end px-4 sm:px-6">
        <div className="pointer-events-auto inline-flex max-w-full flex-wrap items-center justify-end gap-2 rounded-2xl border border-border bg-card/90 px-3 py-2 shadow-soft backdrop-blur-md">
          <span className="mr-1 text-[11px] font-semibold tracking-[0.15em] text-foreground" aria-live="polite">{organLabel(reducedMotion ? "BRAIN" : activeStage)}</span>
          <div className="flex items-center gap-1" role="group" aria-label="Hero organ visualization stages">
            {ORGAN_STAGES.map((stage) => (
              <button
                key={stage}
                type="button"
                className="nf-stage-control"
                aria-label={`Switch to ${stage[0]}${stage.slice(1).toLowerCase()} visualization`}
                aria-pressed={!reducedMotion && activeStage === stage || reducedMotion && stage === "BRAIN"}
                aria-disabled={reducedMotion && stage !== "BRAIN"}
                onClick={() => handleStageClick(stage)}
              >
                <span className="nf-stage-dot" aria-hidden="true" />
              </button>
            ))}
          </div>
          {reducedMotion ? <span className="sr-only">Static brain outline shown because reduced motion is enabled.</span> : null}
        </div>
      </div>
    </>
  );
}
