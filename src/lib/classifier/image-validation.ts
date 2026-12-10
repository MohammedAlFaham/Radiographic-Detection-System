/**
 * Validate that a locally decoded image has real dimensions.
 * The PDF specifies an editable file-size limit but does not define pixel
 * dimensions; the configured byte limit is enforced by ModelClassifier.
 */
export function isSafeXrayDimensions(width: number, height: number): boolean {
  return Number.isSafeInteger(width) && Number.isSafeInteger(height) && width > 0 && height > 0;
}

/** Decode locally before preview/prediction; the image never leaves this browser. */
export async function hasSafeDecodedXrayDimensions(file: File): Promise<boolean> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    try { return isSafeXrayDimensions(bitmap.width, bitmap.height); }
    finally { bitmap.close(); }
  }

  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const safe = isSafeXrayDimensions(image.naturalWidth, image.naturalHeight);
      URL.revokeObjectURL(url);
      resolve(safe);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(false);
    };
    image.src = url;
  });
}
