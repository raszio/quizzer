# Astro Starter

The starting template for client websites. Each client site is made from it and keeps its own copy of this glossary. Content is in Portuguese by default, with English as an option; URLs are in English, except Artigo slugs, which follow their Locale.

## Language

### Images and files

**Asset bucket**:
The public storage where every image and downloadable file of the site lives, in a folder named after the site's domain (`<domain>/assets/`), served from the bucket's public URL. It is shared by every client site and does not allow deletes.
_Avoid_: CDN, S3, storage, uploads

**Master**:
The original, full-resolution file uploaded to the asset bucket. The single source of truth for an image; never resized by hand.
_Avoid_: original, source image, raw

**Derivative**:
A resized, re-encoded copy of a master produced when the site is built, sized for the container it is shown in.
_Avoid_: thumbnail, variant, optimized image

**Image name**:
The path of a master relative to `assets/img/`, e.g. `shared/datacenter.webp`. The only way the site refers to an image.
_Avoid_: image key, image id, URL

**Image registry**:
The list of images that belong to no Artigo, Página de ajuda or Política (brand, shared and Page copy images), with their alt text per Locale. An image placed in an entry carries its alt text in that entry instead.
_Avoid_: manifest, image map

**Share image**:
The picture shown when a page is shared on WhatsApp, LinkedIn or elsewhere: a 1200×630 derivative of a master. An Artigo's cover, a CMS override, or the default share image.
_Avoid_: og:image, thumbnail, social card

**Legacy path**:
A file in the asset bucket that predates the naming rules and is tolerated until someone with delete rights removes it.
_Avoid_: old file, orphan

### Editing

**CMS**:
The editing screen at `/admin/` where an Editor changes content and Page copy and uploads masters. Every save is published right away; there is no draft or review step beyond an Artigo's draft flag.
_Avoid_: admin, painel, backoffice, dashboard

**Editor**:
A person who signs in to the CMS with a GitHub account allowed to write to the site's repository.
_Avoid_: author (an Artigo's byline), admin, user

**Page copy**:
The editable text of a marketing page (home, services, contact) in one Locale, kept apart from the page's layout so the CMS can edit it.
_Avoid_: page content, strings, translations

**Dados da empresa**:
The site's name, description, legal name, CPF / CNPJ, email, phones, address, Maps link, social networks and working hours, edited once in the CMS and shown wherever the site needs them (footer, contact page, metadata). Only the description and working hours differ per Locale.
_Avoid_: settings, config, site info, company info
In English: Company details.

**Script**:
Third-party code an Editor pastes in the CMS to run on every page, such as analytics or a chat widget. Either runs on every visit or waits for Consentimento.
_Avoid_: tag, snippet, embed, pixel (one kind of Script)

**Consentimento**:
A visitor's choice, through the cookie banner, of which categories of Scripts may run (Análise, Marketing); Necessários always run. Can be changed at any time from the footer.
_Avoid_: cookies, opt-in, permission
In English: Consent.

**UI string**:
A short interface label shared across pages, such as a button, menu item or date format. Changed by a developer, not in the CMS.
_Avoid_: copy, label, translation

### Identity

**Role token**:
A named purpose, e.g. primary, action, ink, hairline, given a color in the site's CSS. What pages and components use, so a client's brand changes the values and nothing else.
_Avoid_: semantic color, alias, variable, design system (a site has none of its own)

### Site

**Locale**:
One of the site's languages, turned on in `site.config.ts`: `pt` (Brazilian Portuguese) and, as an option, `en` (English). The first is the default, with unprefixed URLs; every other one lives under `/<locale>/`. On a site with more than one, every page exists in all of them.
_Avoid_: language, lang, translation

**Language switcher**:
The header control that moves the visitor to the same page in another Locale, shown only on a site with more than one. Shows each Locale's flag (Brazil for `pt`, United States for `en`) next to its name. The site never picks a Locale for the visitor.
_Avoid_: language selector, locale picker, flag menu

**Site config**:
The one file (`site.config.ts`) holding what changes from one client site to the next: its address, Locales, the repository the CMS saves to, the contact form endpoint and its asset bucket key. Everything else that names the site is derived from it.
_Avoid_: settings, env, config (alone)

**Placeholder**:
A value the template ships so a new site builds on day one, such as the company name "Nome da empresa" or the template notice in the Política de privacidade. The build warns until each is replaced.
_Avoid_: default, dummy, sample

### Content

**Artigo**:
A dated piece written for a general audience, listed at `/blog`. Belongs to one category (Novidades, Guias…).
_Avoid_: post, blog post, notícia
In English: Article. Categories are translated too (Novidades → News, Guias → Guides).

**Central de ajuda**:
The set of Páginas de ajuda, found at `/docs`, divided into Seções.
_Avoid_: docs, help center, base de conhecimento, FAQ
In English: Help Center.

**Seção**:
One topic area of the Central de ajuda, e.g. Primeiros passos or Pagamentos.
_Avoid_: categoria (reserved for Artigos), section

**Página de ajuda**:
One page of the Central de ajuda explaining how to do or fix one thing. Undated; kept current.
_Avoid_: artigo de ajuda, guia (Guias is an Artigo category), doc, tutorial

**Política**:
One of the documents that set the rules between the company and the site's visitors or clients, found at `/policies`, such as the Política de privacidade or the Termos de uso. Dated.
_Avoid_: contrato, legal page
In English: Policy. The default Locale's version governs; a translation is for convenience and says so.

**Busca**:
Finding Artigos, Páginas de ajuda, the services page and Políticas by the words in them, from anywhere on the site.
_Avoid_: pesquisa, search
