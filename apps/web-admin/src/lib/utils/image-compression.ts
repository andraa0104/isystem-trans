import imageCompression from 'browser-image-compression';

export interface CompressedImageResult {
  file: File;
  previewUrl: string;
  originalSizeKB: number;
  compressedSizeKB: number;
  savingsPercent: number;
}

/**
 * Sesuai PRD Section 4 (Dual-Layer Image Compression Standard):
 * Client-Side Pre-Compression menggunakan `browser-image-compression`:
 * - maxWidthOrHeight: 1600 px
 * - maxSizeMB: 0.25 (~180-250 KB)
 * - fileType: 'image/webp'
 * - initialQuality: 0.80
 * Menjaga ketajaman teks nota/odometer saat di-zoom 200-300% di web-admin.
 */
export async function compressReceiptImage(rawFile: File): Promise<CompressedImageResult> {
  const originalSizeKB = Math.max(1, Math.round(rawFile.size / 1024));

  const compressedBlob = await imageCompression(rawFile, {
    maxSizeMB: 0.25,
    maxWidthOrHeight: 1600,
    useWebWorker: true,
    fileType: 'image/webp',
    initialQuality: 0.8,
  });

  const baseName = rawFile.name.replace(/\.[^.]+$/, '') || 'invoice';
  const webpFile = new File([compressedBlob], `${baseName}.webp`, {
    type: 'image/webp',
    lastModified: Date.now(),
  });

  const compressedSizeKB = Math.max(1, Math.round(webpFile.size / 1024));
  const savingsPercent =
    originalSizeKB > compressedSizeKB
      ? Math.round(((originalSizeKB - compressedSizeKB) / originalSizeKB) * 100)
      : 0;

  const previewUrl = URL.createObjectURL(webpFile);

  return {
    file: webpFile,
    previewUrl,
    originalSizeKB,
    compressedSizeKB,
    savingsPercent,
  };
}
