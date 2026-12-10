import fs from "node:fs";

const css = fs.readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");

function blockFor(selector) {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`Missing CSS token block: ${selector}`);
  const open = css.indexOf("{", start);
  let depth = 0;
  for (let index = open; index < css.length; index += 1) {
    if (css[index] === "{") depth += 1;
    if (css[index] === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, index);
    }
  }
  throw new Error(`Unclosed CSS token block: ${selector}`);
}

function tokens(block) {
  return Object.fromEntries([...block.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)].map((match) => [match[1], match[2]]));
}

function luminance(hex) {
  const channels = [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255);
  const linear = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

function ratio(first, second) {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

const themes = {
  light: tokens(blockFor(":root")),
  dark: tokens(blockFor(".dark")),
};

const checks = [
  ["body text / background", "--foreground", "--background", 4.5],
  ["card text / card", "--card-foreground", "--card", 4.5],
  ["popover text / popover", "--popover-foreground", "--popover", 4.5],
  ["muted text / muted surface", "--muted-foreground", "--muted", 4.5],
  ["muted text / subtle surface", "--muted-foreground", "--surface-subtle", 4.5],
  ["primary button label / primary", "--primary-foreground", "--primary", 4.5],
  ["secondary label / secondary", "--secondary-foreground", "--secondary", 4.5],
  ["accent label / accent", "--accent-foreground", "--accent", 4.5],
  ["warning label / warning surface", "--warning-foreground", "--warning-surface", 4.5],
  ["destructive label / destructive", "--destructive-foreground", "--destructive", 4.5],
  ["focus ring / background", "--ring", "--background", 3],
  ["focus ring / card", "--ring", "--card", 3],
  ["UI border / background", "--border", "--background", 3],
  ["UI border / card", "--border", "--card", 3],
  ["network node / background", "--network-node", "--background", 3],
  ["network edge / background", "--network-edge", "--background", 3],
  ["chart accent 1 / card", "--chart-1", "--card", 3],
  ["chart accent 2 / card", "--chart-2", "--card", 3],
  ["chart accent 3 / card", "--chart-3", "--card", 3],
  ["admin sidebar text / sidebar", "--admin-sidebar-foreground", "--admin-sidebar", 4.5],
  ["admin sidebar muted text / sidebar", "--admin-sidebar-muted", "--admin-sidebar", 4.5],
  ["admin sidebar border / sidebar", "--admin-sidebar-border", "--admin-sidebar", 3],
];

let failed = false;
let checked = 0;
for (const [themeName, values] of Object.entries(themes)) {
  for (const [label, foreground, background, minimum] of checks) {
    const first = values[foreground];
    const second = values[background];
    if (!first || !second) {
      console.error(`FAIL ${themeName}: missing token for ${label}`);
      failed = true;
      continue;
    }
    const actual = ratio(first, second);
    const pass = actual >= minimum;
    checked += 1;
    console.log(`${pass ? "PASS" : "FAIL"} ${themeName}: ${label} ${actual.toFixed(2)}:1 (required ${minimum}:1)`);
    if (!pass) failed = true;
  }
}

if (!css.includes("--ease-out: cubic-bezier(0.22, 1, 0.36, 1)")) {
  console.error("FAIL shared ease-out token is missing");
  failed = true;
}
if (!css.includes("--motion-micro: 180ms") || !css.includes("--motion-panel: 280ms")) {
  console.error("FAIL shared motion duration tokens are missing");
  failed = true;
}
console.log(`\n${checked} token contrast pairs checked across light and dark themes.`);
if (failed) process.exitCode = 1;
