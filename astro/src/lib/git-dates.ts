// When each content file last changed: the date of its last git commit
// (docs/adr/0010-seo-tags-built-in-code-with-cms-overrides.md). Read for every
// file in one `git log` call, the first time a page asks. Commits listed in
// .git-dates-ignore-revs (a migration, a mass fix of links) do not count.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/**
 * Last commit date of each file in the output of
 * `git log --format='%x00%H %cI' --name-only`, newest commit first, leaving
 * out the ignored commits.
 */
export function parseGitLog(log: string, ignored: Set<string> = new Set()): Map<string, Date> {
  const dates = new Map<string, Date>();
  for (const commit of log.split('\0').slice(1)) {
    const [header, ...files] = commit.split('\n').map((line) => line.trim());
    const [hash, date] = header.split(' ');
    if (ignored.has(hash)) continue;
    for (const file of files) if (file && !dates.has(file)) dates.set(file, new Date(date));
  }
  return dates;
}

/** The full hashes in an ignore-revs file: one per line, # starts a comment. A short hash would never match, so it fails. */
export function parseIgnoreRevs(text: string): Set<string> {
  const hashes = text.split('\n').map((line) => line.replace(/#.*/, '').trim()).filter(Boolean);
  for (const hash of hashes) if (!/^[0-9a-f]{40}$/.test(hash)) throw new Error(`.git-dates-ignore-revs: "${hash}" is not a full commit hash`);
  return new Set(hashes);
}

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

let dates: Map<string, Date> | undefined;

function load(): Map<string, Date> {
  try {
    if (git('rev-parse', '--is-shallow-repository').trim() === 'true') {
      throw new Error('the clone is shallow, so every last-modified date would be wrong; fetch the full history (git fetch --unshallow) before building');
    }
    // Paths relative to the Astro project, as content entries name them.
    const ignored = parseIgnoreRevs(readFileSync('.git-dates-ignore-revs', 'utf8'));
    // core.quotePath=false: non-ASCII paths come back as written, not quoted and escaped.
    return parseGitLog(git('-c', 'core.quotePath=false', 'log', '--relative', '--format=%x00%H %cI', '--name-only', '--', 'src/content'), ignored);
  } catch (e) {
    if (process.env.CI) throw new Error(`git dates: ${(e as Error).message}`, { cause: e });
    return new Map();
  }
}

/**
 * Date of the last commit of a file, by its path from the Astro project (an
 * entry's filePath, e.g. "src/content/blog/pt/x.mdx"). Undefined for a file
 * not committed yet; outside CI also when git is unavailable.
 */
export function lastModified(file: string | undefined): Date | undefined {
  if (!file) return undefined;
  dates ??= load();
  return dates.get(file);
}
