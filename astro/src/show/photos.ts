// Loads the photos before the Show starts, so that it does not need the network for them.
import type { Nominee } from '../n8n/client.ts';

/** On a slow network, many downloads at a time would all take too long. */
const AT_A_TIME = 3;
/** A photo whose download takes longer counts as failed, so one bad link cannot hold up the Show. */
const TIMEOUT_MS = 20_000;

/** `signal` aborts when the photo is given up. */
export type Download<Photo> = (url: string, signal: AbortSignal) => Promise<Photo>;

/** Downloads a photo in the browser, ready to be drawn. */
export const downloadImage: Download<HTMLImageElement> = async (url, signal) => {
  const image = new Image();
  image.alt = '';
  image.src = url;
  // Without an address the browser stops the download, and `decode` fails.
  signal.addEventListener('abort', () => image.removeAttribute('src'));
  await image.decode();
  return image;
};

/** Null when the photo cannot be shown. */
async function loadPhoto<Photo>({ photoUrl, name }: Nominee, download: Download<Photo>): Promise<Photo | null> {
  const abort = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      abort.abort();
      reject(new Error('timeout'));
    }, TIMEOUT_MS);
  });
  try {
    return await Promise.race([download(photoUrl, abort.signal), timeout]);
  } catch {
    console.warn(`The photo of ${name} did not load: ${photoUrl}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Loads the photos and returns them by Nominee ID; those that failed are
 * missing. Show these same elements: they hold the picture, so nothing is
 * requested again.
 */
export async function loadPhotos<Photo>(nominees: Nominee[], download: Download<Photo>, onProgress: (done: number, total: number) => void) {
  const photos = new Map<string, Photo>();
  const waiting = [...nominees];
  let done = 0;
  onProgress(done, nominees.length);

  async function loadNext(): Promise<void> {
    const nominee = waiting.shift();
    if (!nominee) return;
    const photo = await loadPhoto(nominee, download);
    if (photo) photos.set(nominee.id, photo);
    onProgress(++done, nominees.length);
    return loadNext();
  }

  await Promise.all(Array.from({ length: AT_A_TIME }, loadNext));
  return photos;
}
