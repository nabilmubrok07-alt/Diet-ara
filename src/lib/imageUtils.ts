export interface CompressedPhoto {
  dataUrl: string;
  base64: string;
  mimeType: 'image/jpeg';
}

const MAX_DATA_URL_LENGTH = 210000;

/**
 * Resize and compress a food photo in-browser so it stays crisp as a journal thumbnail
 * and fits comfortably inside a compact Firestore document (<160 KB).
 */
export async function compressMealPhoto(file: File): Promise<CompressedPhoto> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File yang dipilih harus berupa gambar.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      el.src = bitmapUrl;
    });

    let maxDim = 640;
    let quality = 0.72;
    let dataUrl = '';

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Browser tidak mendukung pemrosesan gambar.');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= MAX_DATA_URL_LENGTH) {
        break;
      }
      maxDim = Math.round(maxDim * 0.8);
      quality = Math.max(0.45, quality - 0.08);
    }

    if (dataUrl.length > MAX_DATA_URL_LENGTH) {
      throw new Error('Ukuran foto terlalu besar. Coba pilih foto yang lebih kecil.');
    }

    const base64 = dataUrl.split(',')[1] || '';
    return {
      dataUrl,
      base64,
      mimeType: 'image/jpeg',
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
