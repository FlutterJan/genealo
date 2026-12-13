export interface CompressedImageResult {
  fullFile: File;
  thumbBlob: Blob;
  width: number;
  height: number;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Nie udało się wczytać obrazu.'));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Nie udało się skompresować obrazu.'));
      },
      mimeType,
      quality
    );
  });
}

/**
 * Compresses an uploaded photo in the browser to WebP (max 1920px) + 256px avatar/grid thumbnail.
 */
export async function compressPhotoToWebP(
  file: File,
  maxDimension = 1920,
  thumbDimension = 256
): Promise<CompressedImageResult> {
  const img = await loadImage(file);
  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const mainCanvas = document.createElement('canvas');
  mainCanvas.width = width;
  mainCanvas.height = height;
  const ctx = mainCanvas.getContext('2d');
  if (!ctx) throw new Error('Brak kontekstu 2D w przeglądarce.');
  ctx.drawImage(img, 0, 0, width, height);

  const mainBlob = await canvasToBlob(mainCanvas, 'image/webp', 0.84);
  const baseName = file.name.replace(/\.[^.]+$/, '');
  const fullFile = new File([mainBlob], `${baseName}.webp`, { type: 'image/webp' });

  const thumbScale = Math.min(1, thumbDimension / Math.max(img.width, img.height));
  const tw = Math.max(1, Math.round(img.width * thumbScale));
  const th = Math.max(1, Math.round(img.height * thumbScale));

  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = tw;
  thumbCanvas.height = th;
  const tCtx = thumbCanvas.getContext('2d');
  if (!tCtx) throw new Error('Brak kontekstu miniatury.');
  tCtx.drawImage(img, 0, 0, tw, th);
  const thumbBlob = await canvasToBlob(thumbCanvas, 'image/webp', 0.8);

  return { fullFile, thumbBlob, width, height };
}
