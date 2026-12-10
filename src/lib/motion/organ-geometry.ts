export type OrganStage = "BRAIN" | "LUNGS" | "HEART";

export type CanvasPoint = {
  x: number;
  y: number;
};

export const ORGAN_STAGES: readonly OrganStage[] = ["BRAIN", "LUNGS", "HEART"];

export function cubicEaseInOut(value: number): number {
  const t = Math.max(0, Math.min(1, value));
  return t < 0.5
    ? 4 * t * t * t
    : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function particleCountForWidth(width: number): number {
  if (width < 768) return 65;
  if (width < 1024) return 90;
  return 140;
}

export function connectionDistanceForWidth(width: number): number {
  if (width < 768) return 48;
  if (width < 1024) return 68;
  return 94;
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function insideBrain(x: number, y: number): boolean {
  const side = x < 0 ? -1 : 1;
  const localX = (x - side * 0.43) / 0.51;
  const localY = y / 0.9;
  const angle = Math.atan2(localY, localX);
  const foldedBoundary = 1 + 0.055 * Math.sin(angle * 8 + side * 0.3) + 0.025 * Math.cos(angle * 13);
  const radial = localX * localX + localY * localY;
  return radial <= foldedBoundary * foldedBoundary && Math.abs(x) > 0.025;
}

function insideLung(x: number, y: number): boolean {
  const side = x < 0 ? -1 : 1;
  const vertical = (y + 0.02) / 0.91;
  const taper = 0.29 + ((y + 0.91) / 1.82) * 0.13;
  const horizontal = (x - side * 0.43) / taper;
  const notch = side * x > 0.82 && y < -0.2;
  return horizontal * horizontal + vertical * vertical <= 1 && !notch;
}

function insideHeart(x: number, y: number): boolean {
  // Implicit heart curve, rotated into a slightly anatomical orientation.
  const rotation = -0.12;
  const rotatedX = x * Math.cos(rotation) - y * Math.sin(rotation);
  const rotatedY = x * Math.sin(rotation) + y * Math.cos(rotation);
  const mathY = -rotatedY + 0.08;
  const radius = rotatedX * rotatedX + mathY * mathY - 1;
  return radius * radius * radius - rotatedX * rotatedX * mathY * mathY * mathY <= 0;
}

function lungBranchPoint(random: () => number): CanvasPoint {
  const side = random() < 0.5 ? -1 : 1;
  const branchLevel = Math.floor(random() * 4);
  const progress = random();
  const spread = 0.18 + branchLevel * 0.095;
  const endY = -0.18 + branchLevel * 0.31;
  const curve = Math.sin(progress * Math.PI * 0.82) * 0.07;
  return {
    x: side * (0.055 + spread * progress + curve) + (random() - 0.5) * 0.045,
    y: -0.91 + (endY + 0.91) * progress + (random() - 0.5) * 0.045,
  };
}

function heartVesselPoint(random: () => number): CanvasPoint {
  const progress = random();
  const angle = Math.PI * (0.08 + progress * 0.84);
  const side = random() < 0.5 ? -1 : 1;
  const archX = 0.42 * Math.cos(angle);
  const archY = -0.91 - 0.17 * Math.sin(angle);
  const branchProgress = random();
  return {
    x: archX + side * branchProgress * 0.13 + (random() - 0.5) * 0.04,
    y: archY + branchProgress * (0.12 + random() * 0.12) + (random() - 0.5) * 0.04,
  };
}

function pointInsideStage(stage: OrganStage, x: number, y: number): boolean {
  if (stage === "BRAIN") return insideBrain(x, y);
  if (stage === "LUNGS") return insideLung(x, y);
  return insideHeart(x, y);
}

function fallbackBoundaryPoint(stage: OrganStage, progress: number): CanvasPoint {
  const angle = progress * Math.PI * 2;
  if (stage === "BRAIN") {
    const side = Math.cos(angle) < 0 ? -1 : 1;
    return {
      x: side * 0.43 + Math.cos(angle) * 0.46,
      y: Math.sin(angle) * 0.88,
    };
  }
  if (stage === "LUNGS") {
    const side = Math.cos(angle) < 0 ? -1 : 1;
    return {
      x: side * 0.43 + Math.cos(angle) * 0.34,
      y: Math.sin(angle) * 0.88,
    };
  }
  const heartAngle = angle;
  const x = 16 * Math.pow(Math.sin(heartAngle), 3) / 19;
  const y = -(13 * Math.cos(heartAngle) - 5 * Math.cos(2 * heartAngle) - 2 * Math.cos(3 * heartAngle) - Math.cos(4 * heartAngle)) / 18;
  return { x, y };
}

/**
 * Procedurally samples a target cloud for the requested organ. Coordinates are
 * returned in CSS pixels; no fixed particle coordinate arrays are stored.
 */
export function makeOrganTargets(
  stage: OrganStage,
  count: number,
  width: number,
  height: number,
): CanvasPoint[] {
  const safeCount = Math.max(1, Math.floor(count));
  const random = seededRandom(
    0x4e465247 ^ (stage === "BRAIN" ? 11 : stage === "LUNGS" ? 29 : 47) ^ safeCount,
  );
  const centerX = width * (width < 768 ? 0.72 : 0.77);
  const centerY = height * 0.49;
  const scaleX = Math.max(1, Math.min(width * 0.205, height * 0.45, 310));
  const scaleY = Math.max(1, Math.min(height * 0.42, width * 0.205, 285));
  const result: CanvasPoint[] = [];

  for (let index = 0; index < safeCount; index += 1) {
    let candidate: CanvasPoint | null = null;
    const useBranch = stage === "LUNGS" && index % 7 === 0;
    const useVessel = stage === "HEART" && index % 9 === 0;

    if (useBranch) {
      candidate = lungBranchPoint(random);
    } else if (useVessel) {
      candidate = heartVesselPoint(random);
    } else {
      for (let attempt = 0; attempt < 240; attempt += 1) {
        const x = random() * 2.2 - 1.1;
        const y = random() * 2.2 - 1.1;
        if (pointInsideStage(stage, x, y)) {
          candidate = { x, y };
          break;
        }
      }
    }

    candidate ??= fallbackBoundaryPoint(stage, (index + 0.5) / safeCount);
    result.push({
      x: centerX + candidate.x * scaleX,
      y: centerY + candidate.y * scaleY,
    });
  }

  return result;
}
