# Step 10 — Animations, Motion Architecture & UI Polish

This step continues from the clean Step 9 project and adds the shared motion system without changing the database or authentication architecture.

## 1. Procedural hero canvas

Implemented in:

- `src/components/home/HeroOrganCanvas.tsx`
- `src/lib/motion/organ-geometry.ts`

`HeroOrganCanvas` is mounted in the homepage hero. Its canvas is an absolutely positioned visual layer, so it does not participate in page layout and does not push or resize hero content.

### Canvas behaviour

- Generates BRAIN, LUNGS and HEART target points procedurally with shape-specific parametric / implicit boundaries and seeded sampling. It does not store a fixed array of particle coordinates.
- Uses approximately 140 particles at widths of 1024px and above, 90 particles from 768px to 1023px, and 65 particles below 768px.
- Uses a 7000ms stage hold and an 1800ms morph with cubic ease-in-out and a 270ms per-particle stagger window.
- Scales the backing bitmap by `devicePixelRatio` (capped at 2.5) while drawing in CSS-pixel coordinates.
- Reads `--network-node`, `--network-edge` and `--network-spotlight` from computed root CSS variables. A `MutationObserver` watches root class/style changes so the canvas follows next-themes light/dark changes without remounting.
- Applies subtle repulsion to nodes close to the pointer and weaker attraction to nodes in the outer portion of a 120px influence radius. Velocity is damped and returns nodes toward their stage targets.
- Renders a radial spotlight before particles and edges; the visual canvas layer itself has `pointer-events: none`.
- Uses `IntersectionObserver` to pause off-screen. Scroll/viewport visibility checks are used as a fallback when `IntersectionObserver` is unavailable. It also pauses while the document is hidden.
- Cleans up animation frames, observers, media-query subscriptions, and all window/document listeners on unmount.
- `prefers-reduced-motion: reduce` stops the animation loop and shows a static procedural BRAIN outline. The three controls remain keyboard-focusable; LUNGS and HEART are marked `aria-disabled` under reduced motion.
- The hero stage controls are placed after the hero content in DOM order, so keyboard navigation follows the visible content before reaching the organ controls.

## 2. Shared motion system

Implemented in:

- `src/components/motion/MotionEffects.tsx`
- `src/components/motion/MagneticCTA.tsx`
- `src/components/providers/AppProviders.tsx`
- `src/app/globals.css`

`MotionEffects` is mounted once in `AppProviders`, which is shared by the Public Website, Doctors' Portal and Admin Console. It observes main sections and rounded card containers, applies a single reveal transition, unobserves each element after its first reveal, and immediately reveals content when reduced motion is preferred. A focus-in handler prevents keyboard focus from remaining on an element hidden by a pending reveal.

### Shared motion tokens

- `--ease-out: cubic-bezier(0.22, 1, 0.36, 1)`
- `--motion-micro: 180ms`
- `--motion-panel: 280ms`

### Interaction behaviours

- Buttons scale subtly and receive a soft primary-colour glow on hover; focus-visible receives the same feedback plus a 2px/2px-offset focus outline. Active state supplies press feedback.
- Cards lift with a primary border and soft shadow. Focus-within gets the equivalent keyboard/touch treatment.
- Navigation links have an animated underline on hover and keyboard focus.
- The magnetic effect is isolated to the public homepage's primary “Try the AI Model” hero CTA. It is capped at ±6px and disabled for coarse/touch pointers and reduced motion; it resets on pointer leave and blur.
- Action links that scale on hover use `.nf-hover-scale` for matching focus-visible feedback.
- Image, SVG and video content zoom slightly inside clipped rounded `.nf-image-frame` wrappers.
- Discussion Confirm Observation and Helpful icons/counts animate only after successful actions. Their timer is cleared on unmount.
- Discussion category chips animate a sliding active highlight and expose `aria-pressed`.
- Form fields receive a primary-colour focus glow.
- The notification bell shakes only when a refreshed unread count increases; its timeout is cleared on unmount.
- The report success checkmark animation remains in place and is suppressed for reduced motion.
- Touch devices use active/tap states and mobile controls have a 44px minimum touch dimension.
- Reduced-motion CSS disables transitions, transforms and decorative animation; the hero canvas uses the static brain fallback.

## 3. Cross-interface changelog

### Public Website

- Added `HeroOrganCanvas` behind the hero content; the canvas is absolutely positioned to avoid layout contribution.
- Added procedural BRAIN → LUNGS → HEART cycling, stage label/controls, pointer response, spotlight, DPR scaling, theme sync, off-screen pause and reduced-motion fallback.
- Moved the stage controls after hero content in DOM order to fix keyboard tab sequence.
- Limited magnetic motion to the primary hero CTA, with ±6px cap and touch/reduced-motion guards.
- Added focus-equivalent scaling to the demo CTA and top-level login/register/open-portal action links.
- Added a clipped image-frame zoom effect to the chest X-ray illustration.
- Public sections are enrolled in the shared once-only scroll reveal.

### Doctors' Portal

- Applied the same global scroll reveal, timing tokens, focus ring, button feedback, image-frame behaviour and nav underline.
- Added sliding highlight hover/focus parity to discussion category filters.
- Kept Confirm Observation / Helpful bounce and count-pop effects tied to successful actions only; timer cleanup runs on unmount.
- Kept the notification bell shake tied only to an increase in the unread count; timer cleanup runs on unmount.
- Added focus-equivalent scaling for report action links and shared focus glow for forms.
- Increased mobile interactive hit areas to at least 44px where covered by shared controls.

### Admin Console

- Applied the same global scroll reveal and timing system to admin sections and card containers, using shared light/dark theme tokens.
- Applied keyboard focus rings and matching focus-within card lift to admin cards and navigation.
- Added animated underlines to admin navigation links.
- Raised shared border token contrast so the admin sidebar boundary exceeds the 3:1 non-text contrast target in both themes.
- No admin action, permission, route or database behaviour was changed by this step.

## 4. Audit results

### Verified by automated checks

- Motion geometry tests cover easing endpoints, responsive particle counts, connection distances, finite/in-bounds generated points, repeatable sampling and distinct organ point clouds.
- Motion architecture tests cover the timing tokens, focus/touch states, ±6px magnetic cap, reduced-motion guard, once-only reveal observer, global provider mount, DPR/theme/visibility/listener lifecycle, organ controls, CTA scoping, and transform-only layout behaviour.
- Existing privacy, performance, notifications and admin authorization test suites continue to run.
- `scripts/audit-contrast.mjs` calculates WCAG contrast ratios from light/dark CSS variables. It checks body/card/popover/muted text, button labels, secondary/accent/warning/destructive labels, focus rings, borders, network colours, chart accents and admin sidebar text/border.
- Static TypeScript/TSX transpile parsing and local import resolution are run on the full `src` tree.

### Contrast audit

The 44 checked theme-token pairs passed:

- Normal text pairs: minimum 4.5:1.
- UI boundaries, focus indicators and chart/network accents: minimum 3:1.
- Light/dark muted labels, focus rings, and admin sidebar text/borders were checked separately.

The canvas network edges are intentionally rendered with low alpha as decorative background texture; the token contrast audit checks the underlying edge token. The edge mesh is not the only carrier of stage information: the visible stage label and accessible buttons are provided separately.

### Checks that still require a browser on the user's machine

The dependency installation could not complete in the current build environment, so a real Next.js dev server/browser was not available for a genuine page-by-page visual run. Therefore this package does **not** claim that the following have been browser-verified:

- Every route rendered in light and dark mode.
- Live Tab/Enter/Space walkthrough and screen-reader announcements.
- Actual zero CLS measurements and browser console cleanliness.
- Actual overflow/overlap measurements at 375px and 768px.
- Live listener/timer leak inspection during browser route switching.

Source and automated checks confirm that transitions use opacity/transform (not margin/top/left), the canvas is absolutely positioned, interactive stage controls are 44px, reduced-motion behaviour is coded, and observers/listeners/RAF/timers have cleanup paths. Please complete the browser checklist below after installing the project dependencies.

## 5. Local browser audit checklist

Run `npm install`, then `npm run dev`. Open Chrome DevTools and check:

1. Visit all public routes (`/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/terms`, `/privacy`) in light and dark themes.
2. Sign in as a normal healthcare user and visit all portal routes under `/portal`; switch themes on discussions, reports, scan, profile, knowledge and notifications pages.
3. Sign in as an administrator and visit `/admin`, `/admin/reports`, `/admin/moderation`, `/admin/users`, `/admin/performance`, `/admin/blind-spots`, `/admin/knowledge`, `/admin/knowledge/new`, `/admin/knowledge/[id]` and `/admin/audit` in both themes.
4. Use keyboard only: Tab/Shift+Tab through the public navbar, hero CTAs, stage indicators, forms, portal/sidebar and admin actions. Confirm a visible focus ring; activate buttons with Enter/Space. No focus should remain inside a hidden reveal.
5. Emulate 375×812 and 768×1024 viewports. Check horizontal scrolling, canvas stage control wrapping, hero copy/image separation and 44×44px interactive targets.
6. In DevTools Rendering, enable `prefers-reduced-motion: reduce`: the hero must show only the static BRAIN outline and all other reveals/transitions must be immediate/static.
7. Watch the Console while switching routes/themes and using discussions/notifications. Confirm there are no errors and no repeated timer/observer activity after unmount.
8. In Performance, record a short page load and check Cumulative Layout Shift; canvas and reveal transitions should not contribute layout movement.

## 6. Commands

```powershell
npm install
npm test
npm run typecheck
npm run lint
npm run build
npm run dev
```

No database migrations or sample records are added in Step 10.
