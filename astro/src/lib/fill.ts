// Page copy can name facts that live elsewhere (a price, a plan limit) with
// {tokens}, so a price is still written in one place (docs/adr/0007-page-copy-out-of-astro-files.md).
// Each page decides which tokens its copy can use; an unknown one fails the build.

type Values = Record<string, string | number>;

/** Replaces the {tokens} of a text. Tokens named in `later` are kept for another fill. */
export function fill(text: string, values: Values, later: string[] = []): string {
  return text.replace(/\{(\w+)\}/g, (token, name: string) => {
    if (later.includes(name)) return token;
    if (!(name in values)) {
      const known = [...Object.keys(values), ...later].map((k) => `{${k}}`).join(', ') || 'none';
      throw new Error(`page copy: unknown ${token} in "${text}". Tokens this text can use: ${known}`);
    }
    return String(values[name]);
  });
}

/**
 * fill() on every text of a page's copy. `later` names, per field, the tokens
 * the view fills itself afterwards (e.g. { signUpMessage: ['plan'] }); they are
 * kept in that field and everything inside it, and unknown anywhere else.
 */
export function fillAll<T>(copy: T, values: Values, later: Record<string, string[]> = {}, keep: string[] = []): T {
  if (typeof copy === 'string') return fill(copy, values, keep) as T;
  if (Array.isArray(copy)) return copy.map((item) => fillAll(item, values, later, keep)) as T;
  if (copy && typeof copy === 'object') {
    return Object.fromEntries(Object.entries(copy).map(([k, v]) => [k, fillAll(v, values, later, [...keep, ...(later[k] ?? [])])])) as T;
  }
  return copy;
}
