// The dev server serves public/admin/index.html only by its full name, while
// Netlify also serves it at /admin/. This makes /admin/ work in dev too.
import type { AstroIntegration } from 'astro';

export default function adminIndex(): AstroIntegration {
  return {
    name: 'admin-index',
    hooks: {
      'astro:server:setup': ({ server }) => {
        server.middlewares.use((req, _res, next) => {
          if (req.url === '/admin/') req.url = '/admin/index.html';
          next();
        });
      },
    },
  };
}
