import "server-only";
import { projectConfig } from "@/config/project";
import type { PublicClassifierConfig } from "@/lib/classifier/types";

export function getPublicClassifierConfig(): PublicClassifierConfig {
  return {
    modelUrl: projectConfig.classifier.modelUrl,
    apiUrl: projectConfig.classifier.apiUrl,
    lowConfidenceThreshold: projectConfig.classifier.lowConfidenceThreshold,
    mode: projectConfig.classifier.mode,
    maxImageBytes: projectConfig.classifier.maxImageBytes,
  };
}
