import imageCompression from 'browser-image-compression';

export interface UploadedProductImages {
  image_key: string;
  thumb_key: string;
}

export async function compressAndUploadProductImage(
  file: File
): Promise<UploadedProductImages> {
  const [fullBlob, thumbBlob] = await Promise.all([
    imageCompression(file, {
      maxWidthOrHeight: 800,
      maxSizeMB: 0.4,
      fileType: 'image/webp',
      useWebWorker: true,
      initialQuality: 0.82
    }),
    imageCompression(file, {
      maxWidthOrHeight: 200,
      maxSizeMB: 0.08,
      fileType: 'image/webp',
      useWebWorker: true,
      initialQuality: 0.78
    })
  ]);

  const formData = new FormData();
  formData.append('full', fullBlob, 'full.webp');
  formData.append('thumb', thumbBlob, 'thumb.webp');

  const res = await fetch('/api/media/upload', {
    method: 'POST',
    body: formData
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? 'Failed to upload image');
  }

  return (await res.json()) as UploadedProductImages;
}
