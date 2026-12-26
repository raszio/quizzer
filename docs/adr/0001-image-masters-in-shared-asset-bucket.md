# Image masters live in the shared asset bucket; derivatives are built by Astro

_Amended by 0006: entries may name an image by its bucket URL, and images placed in an entry carry their own alt text instead of a registry row._

Images are not stored in the repo. Masters are uploaded to the shared public bucket, each site in its own folder named after its domain (`<domain>/assets/`, derived from `site.config.ts`), served via `pubbr.raszio.com`, and Astro downloads them at build time to generate derivatives that ship with the site. Every image is referenced by its image name through the image registry (`astro/src/data/images.json`), never by raw URL, and `npm run check:images` (run before every build) fails on missing or misnamed images and reports unregistered ones.

## Consequences

- The bucket's IAM policy (`s3FullAccess-NoDestructiveActions`) denies deletes, so the bucket is effectively write-once from dev machines: a rename is a copy that leaves the old object behind. Names must be right before upload; leftovers are listed as legacy paths in `scripts/check-images.mjs` until someone with delete rights removes them.
- Builds need network access to the bucket's public URL. The CDN sends no `cache-control`, so CI should persist Astro's image cache (`astro/node_modules/.astro`) between builds.
- Derivatives are served from the site host (`/_astro/`), not the bucket. SVGs and favicons are served from the bucket directly.
