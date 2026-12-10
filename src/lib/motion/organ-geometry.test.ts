import test from "node:test";
import assert from "node:assert/strict";
import {
  connectionDistanceForWidth,
  cubicEaseInOut,
  makeOrganTargets,
  particleCountForWidth,
  type OrganStage,
} from "./organ-geometry.ts";

const stages: OrganStage[] = ["BRAIN", "LUNGS", "HEART"];

test("cubic ease has fixed endpoints and a smooth midpoint", () => {
  assert.equal(cubicEaseInOut(0), 0);
  assert.equal(cubicEaseInOut(1), 1);
  assert.equal(cubicEaseInOut(0.5), 0.5);
  assert.ok(cubicEaseInOut(0.25) < 0.25);
  assert.ok(cubicEaseInOut(0.75) > 0.75);
});

test("particle density and connection distances respond to viewport width", () => {
  assert.equal(particleCountForWidth(375), 65);
  assert.equal(particleCountForWidth(768), 90);
  assert.equal(particleCountForWidth(1024), 140);
  assert.equal(connectionDistanceForWidth(375), 48);
  assert.equal(connectionDistanceForWidth(768), 68);
  assert.equal(connectionDistanceForWidth(1024), 94);
});

test("each organ target cloud is procedural, finite and within canvas bounds", () => {
  for (const stage of stages) {
    const points = makeOrganTargets(stage, 140, 1440, 620);
    assert.equal(points.length, 140);
    for (const point of points) {
      assert.ok(Number.isFinite(point.x));
      assert.ok(Number.isFinite(point.y));
      assert.ok(point.x >= 0 && point.x <= 1440);
      assert.ok(point.y >= 0 && point.y <= 620);
    }
  }
});

test("organ targets are deterministic for a fixed stage, size and particle count", () => {
  const first = makeOrganTargets("LUNGS", 65, 375, 820);
  const second = makeOrganTargets("LUNGS", 65, 375, 820);
  assert.deepEqual(first, second);
});

test("the three procedural silhouettes produce distinct target clouds", () => {
  const brain = makeOrganTargets("BRAIN", 65, 375, 820);
  const lungs = makeOrganTargets("LUNGS", 65, 375, 820);
  const heart = makeOrganTargets("HEART", 65, 375, 820);
  assert.notDeepEqual(brain, lungs);
  assert.notDeepEqual(lungs, heart);
  assert.notDeepEqual(brain, heart);
});
