"use client";

import jsQR from "jsqr";

type BarcodeDetectorLike = {
  detect: (source: ImageBitmap) => Promise<Array<{ rawValue?: string }>>;
};

type BarcodeDetectorCtor = new (options: { formats: string[] }) => BarcodeDetectorLike;

function scanCanvas(bitmap: ImageBitmap, maxSide: number): string | null {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  const imageData = context.getImageData(0, 0, width, height);
  return jsQR(imageData.data, width, height, { inversionAttempts: "attemptBoth" })?.data ?? null;
}

async function detectRawQr(bitmap: ImageBitmap): Promise<string | null> {
  const Detector = (globalThis as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  if (Detector) {
    try {
      const codes = await new Detector({ formats: ["qr_code"] }).detect(bitmap);
      const hit = codes.find((c) => typeof c.rawValue === "string" && c.rawValue.trim())?.rawValue;
      if (hit) return hit;
    } catch {
      // Fall back to jsQR if the browser's BarcodeDetector cannot decode this image.
    }
  }
  for (const maxSide of [1400, 700]) {
    const hit = scanCanvas(bitmap, maxSide);
    if (hit) return hit;
  }
  return null;
}

/** Reads the raw text payload from a QR code image in the browser. */
export async function decodeQrImage(file: File): Promise<string> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This image could not be opened. Choose a JPG, PNG, or WebP screenshot.");
  }
  try {
    const raw = await detectRawQr(bitmap);
    if (!raw) {
      throw new Error("Could not read a QR code from this image. Upload a clearer screenshot or type the UPI ID manually.");
    }
    return raw;
  } finally {
    bitmap.close();
  }
}
