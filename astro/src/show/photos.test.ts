import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPhotos } from './photos.ts';

const nominees = (count: number) => Array.from({ length: count }, (_, i) => ({ id: `n${i}`, name: `N${i}`, photoUrl: `${i}.jpg`, text: null }));
/** Lets everything that waits only for promises go on. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

/** Downloads that end by hand. */
function downloads() {
  const started: { url: string; signal: AbortSignal; finish: (photo: string) => void; fail: () => void }[] = [];
  const download = (url: string, signal: AbortSignal) => new Promise<string>((resolve, reject) => {
    started.push({ url, signal, finish: resolve, fail: () => reject(new Error('404')) });
    signal.addEventListener('abort', () => reject(signal.reason));
  });
  return { started, download };
}

test('three photos download at a time, and every one gets its turn', async () => {
  const { started, download } = downloads();
  const progress: string[] = [];
  const loading = loadPhotos(nominees(5), download, (done, total) => progress.push(`${done}/${total}`));
  await settle();
  assert.deepEqual(started.map(({ url }) => url), ['0.jpg', '1.jpg', '2.jpg']);
  started[1].finish('foto 1');
  await settle();
  assert.deepEqual(started.map(({ url }) => url), ['0.jpg', '1.jpg', '2.jpg', '3.jpg']);
  started[0].fail();
  await settle();
  for (const i of [2, 3, 4]) started[i].finish(`foto ${i}`);
  assert.deepEqual([...await loading].sort(), [['n1', 'foto 1'], ['n2', 'foto 2'], ['n3', 'foto 3'], ['n4', 'foto 4']]);
  assert.deepEqual(progress, ['0/5', '1/5', '2/5', '3/5', '4/5', '5/5']);
});

test('the 20 seconds of a photo start with its download, not before', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { started, download } = downloads();
  const loading = loadPhotos(nominees(4), download, () => {});
  await settle();
  t.mock.timers.tick(19_000);
  started[0].finish('foto 0');
  await settle();
  assert.equal(started.length, 4);
  t.mock.timers.tick(1000);
  await settle();
  assert.deepEqual(started.map(({ signal }) => signal.aborted), [false, true, true, false], 'a photo that is given up stops downloading');
  t.mock.timers.tick(18_000);
  started[3].finish('foto 3');
  assert.deepEqual([...(await loading).keys()].sort(), ['n0', 'n3']);
});

test('without Nominees there is nothing to wait for', async () => {
  assert.equal((await loadPhotos([], downloads().download, () => {})).size, 0);
});
