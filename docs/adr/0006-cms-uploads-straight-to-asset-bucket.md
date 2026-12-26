# The CMS uploads masters from the browser straight to the asset bucket

Sveltia's built-in S3 media library uploads masters straight from the Editor's browser to the asset bucket (`shared.bucket` in `site.config.ts`, prefix `<domain>/assets/img/`), with no server of our own in between. The credentials belong to an IAM user made for each site alone. Its access key ID is public and lives in `site.config.ts` (`bucketAccessKeyId`). Its secret key is typed into the CMS once by each Editor and stays in that browser; it is never committed and never set on Netlify.

## Considered Options

- **Upload proxy (a Netlify Function that signs upload URLs, secret in Netlify env vars)**: rejected; it keeps the secret off Editors' machines, but it is code to write, secure and keep running on every client site.

## Consequences

- The IAM user may only list, read and put objects under `<domain>/assets/img/` (`docs/cms/iam-policy.json`, with `DOMAIN` replaced). Other sites in the shared bucket stay out of reach, and deletes stay denied (0001).
- The bucket's CORS rules must allow `PUT`, `GET` and `HEAD` from the site's origin. CORS is set per bucket, so the rule (`docs/cms/s3-cors-rule.json`) is added next to the other sites' rules.
- Anyone holding the secret can overwrite any master of this site: S3 cannot deny overwrites by policy. The CMS itself never does: every upload goes straight into `img/` (Sveltia's Markdown field cannot choose a folder per collection, and the library only uploads into the folder it browses, which is `img/` so an Editor can reuse any image of the site), and gets a slugified name with a random suffix (`gmail-settings-1a2b3c4d.png`). To revoke an Editor, rotate the key.
- The CMS stores an image as its public URL, not as its image name. This amends 0001: content may name an image by its asset bucket URL, and the build turns it back into the image name. Any other URL is still rejected.
- An image an Editor places in an Artigo, Página de ajuda or Política carries its alt text in that entry: body images are plain Markdown (`![description](url)`), and each Locale writes its own description in its own file. The CMS cannot check a description inside the body, so `npm run check:images`, which runs before every build, fails on a body image without one or outside the bucket. Covers are decorative (the title is always next to them) and have no description. This amends 0001 again: the image registry keeps only images no entry owns (brand, shared and Page copy images). Editors never have to open it.
- So an image used in two entries has its alt text twice and the two can differ, and no single file lists every image the site uses. We accepted this so that adding an image is one step that a non-technical Editor cannot get wrong. Existing `<Screenshot name="…">` uses keep reading the registry.
