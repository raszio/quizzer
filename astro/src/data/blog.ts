// Blog posts (src/content/blog/<locale>), newest first. Slugs are in the post's
// own language, so every post names the default-Locale post it belongs to
// (translationOf): an original its own slug, a translation the slug of its
// original. The CMS writes it (canonical_slug in src/cms/config.yml).
import { getCollection, type CollectionEntry } from 'astro:content';
import { imageName } from '../lib/image-ref';
import { defaultLocale, inSiteLocale, localized, splitEntryId, type Alternates, type Locale } from '../i18n/locales';

export type Post = CollectionEntry<'blog'>;

export const postLocale = (post: Post) => splitEntryId(post.id).locale;

export function postUrl(post: Post) {
  const { locale, slug } = splitEntryId(post.id);
  return localized(`/blog/${slug}/`, locale);
}

/** The pt slug a post and all its translations share. */
function translationKey(post: Post) {
  const { locale, slug } = splitEntryId(post.id);
  if (locale === defaultLocale) {
    if (post.data.translationOf && post.data.translationOf !== slug) {
      throw new Error(`blog: "${post.id}" is in ${defaultLocale}, so its translationOf must be its own slug`);
    }
    return slug;
  }
  if (!post.data.translationOf) throw new Error(`blog: "${post.id}" needs translationOf, the slug of the ${defaultLocale} post it translates`);
  return post.data.translationOf;
}

// Published posts of every Locale. Fails the build on a cover outside the asset
// bucket and on a translation of a post that does not exist.
async function getAllPosts(): Promise<Post[]> {
  const posts = await getCollection('blog', (p) => inSiteLocale(p) && !p.data.draft);
  const originals = new Set(posts.filter((p) => postLocale(p) === defaultLocale).map(translationKey));
  for (const post of posts) {
    imageName(post.data.cover);
    if (!originals.has(translationKey(post))) {
      throw new Error(`blog: "${post.id}" translates "${post.data.translationOf}", which is not a published ${defaultLocale} post`);
    }
  }
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export async function getPosts(locale: Locale): Promise<Post[]> {
  return (await getAllPosts()).filter((p) => postLocale(p) === locale);
}

/** URL of the post in each Locale it is published in. */
export async function postAlternates(post: Post): Promise<Alternates> {
  const key = translationKey(post);
  const versions = (await getAllPosts()).filter((p) => translationKey(p) === key);
  return Object.fromEntries(versions.map((p) => [postLocale(p), postUrl(p)]));
}

/** Image name of the cover. Covers are decorative: the title is always next to them. */
export const coverOf = (post: Post) => imageName(post.data.cover);

/** Paths of the post pages of a Locale, each with up to 3 related posts: same category first, then the newest of the rest. */
export async function postPaths(locale: Locale) {
  const posts = await getPosts(locale);
  return posts.map((post) => {
    const others = posts.filter((p) => p !== post);
    const related = [
      ...others.filter((p) => p.data.category === post.data.category),
      ...others.filter((p) => p.data.category !== post.data.category),
    ].slice(0, 3);
    return { params: { slug: splitEntryId(post.id).slug }, props: { post, related } };
  });
}
