export type PresentationPhoto = {
  data: string; width: number; height: number; question: string;
  title: string; creator: string; source: string; terms: string;
};

export type PresentationVideo = {
  url: string; title: string; creator: string; terms: string;
  range: string; before: string; after: string; offline: string; qr?: string;
};

export type PresentationMaterials = {
  diagram: 'comparison' | 'none';
  photo?: PresentationPhoto;
  video?: PresentationVideo;
};

export function mediaSourceUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && url.href.length <= 512
      ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export async function readPresentationPhoto(file: File) {
  if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 4 * 1024 * 1024) {
    throw new Error('PNG 또는 JPEG 사진을 4MB 이하로 선택해 주세요.');
  }
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 16_000_000) throw new Error('사진 크기를 1,600만 픽셀 이하로 줄여 주세요.');
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('브라우저에서 사진을 변환하지 못했습니다.');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return { data: canvas.toDataURL('image/jpeg', .88), width: canvas.width, height: canvas.height };
  } finally {
    bitmap.close();
  }
}
