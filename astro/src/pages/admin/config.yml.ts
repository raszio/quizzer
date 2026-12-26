// The Sveltia CMS config, next to public/admin/index.html, generated from the
// template and site.config.ts (src/cms/generate.ts).
import template from '../../cms/config.yml?raw';
import { cmsConfigYaml } from '../../cms/generate';

export const GET = () => new Response(cmsConfigYaml(template), { headers: { 'Content-Type': 'text/yaml; charset=utf-8' } });
