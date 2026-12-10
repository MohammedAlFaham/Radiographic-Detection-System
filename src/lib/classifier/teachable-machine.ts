export type TeachablePrediction = {
  className: string;
  probability: number;
};

export type TeachableModel = {
  predict: (image: HTMLImageElement, flipped?: boolean) => Promise<TeachablePrediction[]>;
  getClassLabels: () => string[];
  getTotalClasses: () => number;
  dispose?: () => void;
};

type TensorFlowGlobal = { version?: { tfjs?: string } };
type TeachableMachineGlobal = {
  load: (checkpointUrl: string, metadataUrl: string) => Promise<TeachableModel>;
};

declare global {
  interface Window {
    tf?: TensorFlowGlobal;
    tmImage?: TeachableMachineGlobal;
  }
}

const TENSORFLOW_SCRIPT = "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@1.3.1/dist/tf.min.js";
const TEACHABLE_MACHINE_SCRIPT = "https://cdn.jsdelivr.net/npm/@teachablemachine/image@0.8.3/dist/teachablemachine-image.min.js";
const scriptLoads = new Map<string, Promise<void>>();

function loadScript(src: string, globalName: "tf" | "tmImage"): Promise<void> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return Promise.reject(new Error("The model library can only load in a browser."));
  }
  if (window[globalName]) return Promise.resolve();

  const existingPromise = scriptLoads.get(src);
  if (existingPromise) return existingPromise;

  const promise = new Promise<void>((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>(`script[data-neuroforge-src="${src}"]`);
    let timeoutId: number | undefined;
    let settled = false;

    const cleanUp = () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      script?.removeEventListener("load", onLoad);
      script?.removeEventListener("error", onError);
    };
    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      cleanUp();
      script?.remove();
      reject(new Error(message));
    };
    const onLoad = () => {
      if (!window[globalName]) {
        fail(`The required browser library did not expose ${globalName}.`);
        return;
      }
      if (settled) return;
      settled = true;
      cleanUp();
      resolve();
    };
    const onError = () => fail("A required model library could not be loaded.");

    if (!script) {
      script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.crossOrigin = "anonymous";
      script.dataset.neuroforgeSrc = src;
      document.head.appendChild(script);
    }

    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });
    timeoutId = window.setTimeout(() => fail("Loading the model library timed out."), 25_000);

    // A script can already be loaded by another part of the page before this
    // call attaches listeners. The global check handles that race.
    if (window[globalName]) onLoad();
  });

  scriptLoads.set(src, promise);
  promise.catch(() => scriptLoads.delete(src));
  return promise;
}

export type LoadedTeachableModel = {
  model: TeachableModel;
  labels: string[];
};

// React Strict Mode can mount, clean up and mount an effect again during
// development. Cache the model promise per URL so that this cycle does not
// trigger duplicate model downloads or model instances.
const modelLoads = new Map<string, Promise<LoadedTeachableModel>>();

export function loadTeachableMachineModel(modelBaseUrl: string): Promise<LoadedTeachableModel> {
  const key = modelBaseUrl.trim();
  const cached = modelLoads.get(key);
  if (cached) return cached;
  const pending = loadTeachableMachineModelUncached(key);
  modelLoads.set(key, pending);
  pending.catch(() => modelLoads.delete(key));
  return pending;
}

async function loadTeachableMachineModelUncached(trimmedUrl: string): Promise<LoadedTeachableModel> {
  if (typeof window === "undefined") throw new Error("The classifier is only available in a browser.");
  if (!trimmedUrl) throw new Error("No model URL has been configured.");

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(trimmedUrl);
  } catch {
    throw new Error("The configured model URL is invalid.");
  }
  if (parsedUrl.protocol !== "https:") throw new Error("The model URL must use HTTPS.");
  const baseUrl = `${parsedUrl.href.replace(/\/+$/, "")}/`;
  const metadataUrl = `${baseUrl}metadata.json`;
  const modelUrl = `${baseUrl}model.json`;

  await loadScript(TENSORFLOW_SCRIPT, "tf");
  const loadedTensorFlowVersion = window.tf?.version?.tfjs;
  if (loadedTensorFlowVersion && loadedTensorFlowVersion !== "1.3.1") {
    throw new Error(`Expected TensorFlow.js 1.3.1 but found ${loadedTensorFlowVersion}.`);
  }
  await loadScript(TEACHABLE_MACHINE_SCRIPT, "tmImage");

  const metadataResponse = await fetch(metadataUrl, { method: "GET", mode: "cors", credentials: "omit" });
  if (!metadataResponse.ok) throw new Error("The model metadata could not be loaded.");
  const metadata: unknown = await metadataResponse.json();
  if (!metadata || typeof metadata !== "object" || !("labels" in metadata)) {
    throw new Error("The model metadata does not contain class labels.");
  }
  const rawLabels = (metadata as { labels?: unknown }).labels;
  if (!Array.isArray(rawLabels) || rawLabels.length === 0 || !rawLabels.every((label) => typeof label === "string" && label.trim().length > 0)) {
    throw new Error("The model metadata contains invalid class labels.");
  }
  const labels = rawLabels as string[];

  const namespace = window.tmImage;
  if (!namespace) throw new Error("The Teachable Machine image library is unavailable.");
  const model = await namespace.load(modelUrl, metadataUrl);
  const runtimeLabels = model.getClassLabels();
  if (!Array.isArray(runtimeLabels) || runtimeLabels.length !== labels.length || runtimeLabels.some((label, index) => label !== labels[index])) {
    model.dispose?.();
    throw new Error("The model labels do not match metadata.json.");
  }
  if (model.getTotalClasses() !== labels.length) {
    model.dispose?.();
    throw new Error("The model class count does not match metadata.json.");
  }

  return { model, labels };
}

export const EXPECTED_MODEL_LABELS = ["Normal", "Pneumonia", "Tuberculosis", "COVID-19"] as const;

export function hasExpectedModelLabels(labels: string[]) {
  if (labels.length !== EXPECTED_MODEL_LABELS.length) return false;
  const actual = [...labels].sort((left, right) => left.localeCompare(right));
  const expected = [...EXPECTED_MODEL_LABELS].sort((left, right) => left.localeCompare(right));
  return actual.every((label, index) => label === expected[index]);
}

export async function readModelMetadataLabels(modelBaseUrl: string): Promise<string[]> {
  const trimmedUrl = modelBaseUrl.trim();
  if (!trimmedUrl) throw new Error("No model URL has been configured.");
  const parsedUrl = new URL(trimmedUrl);
  if (parsedUrl.protocol !== "https:") throw new Error("The model URL must use HTTPS.");
  const baseUrl = `${parsedUrl.href.replace(/\/+$/, "")}/`;
  const response = await fetch(`${baseUrl}metadata.json`, { method: "GET", mode: "cors", credentials: "omit" });
  if (!response.ok) throw new Error("Model metadata could not be loaded.");
  const metadata: unknown = await response.json();
  const labels = metadata && typeof metadata === "object" && "labels" in metadata
    ? (metadata as { labels?: unknown }).labels
    : null;
  if (!Array.isArray(labels) || labels.length === 0 || !labels.every((item) => typeof item === "string" && item.trim())) {
    throw new Error("Model metadata labels are invalid.");
  }
  return labels as string[];
}
