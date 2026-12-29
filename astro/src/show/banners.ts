// Plays the banners of the Winners and the other Guests one after the other, in a loop, until the
// Show moves on. The movement itself is CSS, in pages/show.astro.

const BANNER_MS = 7_000;
/** More awards take longer to read. */
const EXTRA_AWARD_MS = 1_000;

export interface PlayableBanner {
  element: HTMLElement;
  awards: number;
}

/** Returns the function that stops the loop. */
export function playBanners(list: HTMLElement, banners: PlayableBanner[]): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let current: HTMLElement | undefined;
  let leaving: HTMLElement | undefined;

  function play(index: number) {
    const { element, awards } = banners[index];
    // It left the screen long ago. With two banners it is also the next one.
    leaving?.remove();
    leaving = current;
    leaving?.setAttribute('data-leaving', '');
    current = element;
    current.removeAttribute('data-leaving');
    // Being added again also starts its animations again.
    list.append(current);
    // A single banner has nothing to change to, so it stays.
    if (banners.length === 1) return;
    timer = setTimeout(() => play((index + 1) % banners.length), BANNER_MS + EXTRA_AWARD_MS * Math.max(awards - 1, 0));
  }

  play(0);
  return () => clearTimeout(timer);
}

/** Keeps the screen on while nobody touches the computer. Returns the function that lets it turn off again. */
export function keepScreenOn(): () => void {
  let lock: WakeLockSentinel | undefined;
  let stopped = false;

  async function request() {
    // The browser drops the lock whenever the page is hidden.
    if (document.visibilityState !== 'visible') return;
    try {
      // Missing in older browsers.
      const next = await navigator.wakeLock?.request('screen');
      if (stopped) void next?.release();
      else lock = next;
    } catch {
      console.warn('The browser did not allow the Show to keep the screen on.');
    }
  }

  document.addEventListener('visibilitychange', request);
  void request();
  return () => {
    stopped = true;
    document.removeEventListener('visibilitychange', request);
    void lock?.release();
  };
}
