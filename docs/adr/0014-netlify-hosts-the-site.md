# Netlify hosts the site, and Cloudflare keeps the DNS

Netlify builds the site from GitHub and publishes every push to `main`, configured by `netlify.toml` at the repo root. The `davi.dev.br` zone stays on Cloudflare, where `awards` is a CNAME to Netlify. This was the owner's decision.

## Considered options

- **Cloudflare Workers with static files only**: we configured this first and dropped it before it was ever connected. It would have kept the hosting and the DNS in one place.
- **Moving the DNS zone to Netlify**: rejected. One CNAME is enough, and the rest of `davi.dev.br` does not have to change.

## Consequences

- The `awards` record must be "DNS only" in Cloudflare. If Cloudflare proxies it, Cloudflare's own cache and certificate sit in front of Netlify, which can block Netlify's certificate.
- Netlify could run functions, but we do not use them ([ADR 0013](0013-browser-calls-n8n-directly.md)).
