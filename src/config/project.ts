import "server-only";

const rawThreshold = Number(process.env.LOW_CONFIDENCE_THRESHOLD ?? "0.70");
const validThreshold = Number.isFinite(rawThreshold) && rawThreshold >= 0 && rawThreshold <= 1
  ? rawThreshold
  : 0.70;

const modelMode: "api" | "teachable" = process.env.MODEL_MODE === "api" ? "api" : "teachable";
const rawMaxImageMb = process.env.MAX_XRAY_IMAGE_MB?.trim() ?? "";
const parsedMaxImageMb = rawMaxImageMb ? Number(rawMaxImageMb) : Number.NaN;
const maxImageBytes = Number.isFinite(parsedMaxImageMb) && parsedMaxImageMb > 0
  ? Math.round(parsedMaxImageMb * 1024 * 1024)
  : null;

/**
 * Server-only project configuration.
 * Do not import this file from a Client Component. Pass only the specific,
 * non-secret values a browser component needs as props from a Server Component.
 */
export const projectConfig = Object.freeze({
  name: "Radiographic Detection System",
  team: "Team NeuroForge",
  supabase: {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  },
  classifier: {
    modelUrl: process.env.TM_MODEL_URL ?? "https://teachablemachine.withgoogle.com/models/AQqUaahRs/",
    apiUrl: process.env.API_MODEL_URL ?? "",
    lowConfidenceThreshold: validThreshold,
    mode: modelMode,
    // The PDF requires a size limit but leaves its value unspecified.
    // The owner must configure MAX_XRAY_IMAGE_MB before enabling uploads.
    maxImageBytes,
  },
  demoVideoUrl: process.env.DEMO_VIDEO_URL ?? "",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  auth: {
    captchaEnabled: process.env.AUTH_CAPTCHA_ENABLED === "true",
    captchaProvider: process.env.NEXT_PUBLIC_AUTH_CAPTCHA_PROVIDER === "hcaptcha" ? "hcaptcha" : "turnstile",
  },
});
