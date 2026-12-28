export interface CompressedImageResult {
  dataUrl: string;
  sizeKB: number;
}

const MAX_DIMENSION = 800;
const MAX_DATA_URL_LENGTH = 240000; // safely under Firestore rule limit (260,000) and 1 MB doc cap
const ACCEPTED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

/**
 * Compresses an image File client-side via HTML5 Canvas into a compact JPEG data URL
 * so photos can be safely stored in /reportPhotos/{reportId} without bloating queries.
 */
export async function compressImageFile(file: File): Promise<CompressedImageResult> {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP image.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image is too large (max 10 MB before compression).');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read image file. Please try another photo.'));
      el.src = bitmapUrl;
    });

    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height, 1));
    let targetW = Math.max(1, Math.round(img.width * scale));
    let targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image compression is not supported in this browser.');
    }

    const attempts = [
      { scale: 1, quality: 0.65 },
      { scale: 0.85, quality: 0.55 },
      { scale: 0.7, quality: 0.48 },
      { scale: 0.55, quality: 0.42 },
    ];

    for (const attempt of attempts) {
      canvas.width = Math.max(1, Math.round(targetW * attempt.scale));
      canvas.height = Math.max(1, Math.round(targetH * attempt.scale));
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
      if (dataUrl.length <= MAX_DATA_URL_LENGTH) {
        return {
          dataUrl,
          sizeKB: Math.round((dataUrl.length * 3) / 4 / 1024),
        };
      }
    }

    throw new Error('Could not compress this photo small enough. Please choose a simpler or smaller image.');
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
