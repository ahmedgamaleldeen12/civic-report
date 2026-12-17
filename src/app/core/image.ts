// ضغط الصورة لأقل من الحجم المسموح قبل الرفع

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('مش قادر أقرا الصورة دي، جرّب صورة تانية.'));
    };
    img.src = url;
  });
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

export async function compressImage(file: Blob, maxBytes: number, maxDim = 1280): Promise<Blob> {
  // الصور اللي جاية من الكاميرا على الموبايل أحيانًا بتيجي من غير type
  if (!file || (file.type && !file.type.startsWith('image/'))) throw new Error('الملف لازم يكون صورة.');
  const img = await loadImage(file);
  let dim = maxDim;
  for (let attempt = 0; attempt < 5; attempt++) {
    const scale = Math.min(1, dim / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const q of [0.8, 0.65, 0.5, 0.4]) {
      const blob = await toBlob(canvas, q);
      if (blob && blob.size <= maxBytes) return blob;
    }
    dim = Math.round(dim * 0.75);
  }
  throw new Error('الصورة كبيرة جدًا حتى بعد الضغط.');
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
