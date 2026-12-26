// Prints the site's URL from site.config.ts, for the perf:* scripts in the root package.json.
import { siteConfig } from '../site.config.ts';

console.log(siteConfig.url);
