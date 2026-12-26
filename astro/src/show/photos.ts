import type { Contest, Nominee } from '../n8n/client.ts';

/** A photo that takes longer than this counts as failed, so one bad link cannot hold up the Show. */
const TIMEOUT_MS = 20_000;

/** Null when the photo cannot be shown. */
async function loadPhoto({ photoUrl, name }: Nominee): Promise<HTMLImageElement | null> {
  const image = new Image();
  image.alt = '';
  image.src = photoUrl;
  const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS));
  try {
    await Promise.race([image.decode(), timeout]);
    return image;
  } catch {
    console.warn(`The photo of ${name} did not load: ${photoUrl}`);
    return null;
  }
}

/**
 * Loads every photo, and returns the loaded ones by Nominee ID. Show these same
 * elements: they hold the picture, so nothing is requested again.
 */
export async function loadPhotos(contests: Contest[], onProgress: (done: number, total: number) => void) {
  const nominees = contests.flatMap((contest) => contest.nominees);
  const photos = new Map<string, HTMLImageElement>();
  let done = 0;
  onProgress(done, nominees.length);
  await Promise.all(nominees.map(async (nominee) => {
    const photo = await loadPhoto(nominee);
    if (photo) photos.set(nominee.id, photo);
    onProgress(++done, nominees.length);
  }));
  return photos;
}
