"use client";

import jsQR from "jsqr";

interface DetectedBarcode {
  rawValue?: string;
}

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<DetectedBarcode[]>;
}

type BarcodeDetectorConstructor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

function scanWithCanvas(bitmap: ImageBitmap, maxSide: number): string | null {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.fillStyle = "#fff"; // transparent QR PNGs need a white background to preserve contrast
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  const { data } = context.getImageData(0, 0, width, height);
  return jsQR(data, width, height, { inversionAttempts: "attemptBoth" })?.data ?? null;
}

/** Reads a QR code from an uploaded image file in the browser. */
export async function decodeQrImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const Detector = (globalThis as { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
    if (Detector) {
      try {
        const results = await new Detector({ formats: ["qr_code"] }).detect(bitmap);
        const value = results.find((item) => item.rawValue?.trim())?.rawValue?.trim();
        if (value) return value;
      } catch {
        // Fall back to jsQR when BarcodeDetector fails or lacks QR support.
      }
    }

    for (const maxSide of [1400, 700]) {
      const result = scanWithCanvas(bitmap, maxSide);
      if (result?.trim()) return result.trim();
    }
    throw new Error("Could not read a QR code from this image. Upload a clearer screenshot or enter the UPI ID manually.");
  } finally {
    bitmap.close();
  }
}
