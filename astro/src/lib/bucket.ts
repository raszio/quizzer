// This site's folder in the shared asset bucket, derived from its URL
// (site.config.ts), so a new site sets its domain once.
import { bucketFolder, shared, siteConfig } from '../../site.config.ts';

/** Prefix of this site's images inside the bucket, e.g. "acme.com.br/assets/img/". */
export const imagePrefix = `${bucketFolder(siteConfig.url)}/assets/img/`;

/** Public URL every image name is relative to, e.g. "https://pubbr.raszio.com/acme.com.br/assets/img/". */
export const imageBaseUrl = `${shared.bucket.publicUrl}/${imagePrefix}`;
