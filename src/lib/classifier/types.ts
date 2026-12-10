export type PublicClassifierConfig = {
  modelUrl: string;
  apiUrl: string;
  lowConfidenceThreshold: number;
  mode: "teachable" | "api";
  maxImageBytes: number | null;
};
