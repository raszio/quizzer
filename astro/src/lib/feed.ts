// RSS feed of the blog in one Locale: /feed.xml, and /<locale>/feed.xml for
// every other Locale.
import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPosts, postUrl } from '../data/blog';
import { localeInfo, localized, type Locale } from '../i18n/locales';
import { ui } from '../i18n/ui';
import { company } from '../data/site';

export async function buildFeed(context: APIContext, locale: Locale) {
  const t = ui[locale];
  const posts = await getPosts(locale);
  return rss({
    title: t.layout.rssTitle(company.brand),
    description: t.blog.intro,
    // The channel links to the blog's home in this Locale; item links are absolute paths.
    site: new URL(localized('/blog/', locale), context.site).href,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.date,
      link: postUrl(post),
      categories: [t.blog.categories[post.data.category]],
    })),
    customData: `<language>${localeInfo[locale].htmlLang}</language>`,
  });
}
