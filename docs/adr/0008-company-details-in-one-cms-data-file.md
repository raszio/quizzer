# Company details live in one CMS data file

The Dados da empresa live in `src/data/site.json`, edited as a file of the CMS `data` collection. `src/data/site.ts` is a typed loader that re-exports them. Values only a developer should touch (the contact form endpoint) are in `site.config.ts`.

The field set is generic, so the same file serves every client site. The template ships placeholder values, and the build warns until they are replaced (`src/lib/placeholders.ts`).

## Decisions

- Only the description and working hours are per Locale (`{ pt, en }` side by side); everything else is written once.
- Required: site name, legal name, CPF / CNPJ and email. Every other field is optional, and an empty one hides its line or icon everywhere; an empty WhatsApp, or the template's placeholder number, hides every WhatsApp button, the floating one included. The build fails when a required field is empty.
- CPF / CNPJ is one field accepting either format; the site labels it by its length.
- Phone, mobile and WhatsApp are stored as digits with the country code. The display format and the `tel:` / `wa.me` links are built in code, so a number is written once.
- The address is structured (street, number, complement, district, city, state, CEP) so it can feed JSON-LD. Google Maps is a link, never an embedded map: an iframe brings third-party tracking and weight.
- Social networks are fixed optional fields (Facebook, Instagram, LinkedIn, Pinterest, X, YouTube), each with a known icon.
- Working hours stay free text per Locale (regular hours and emergencies), not structured times.

## Consequences

- The footer, the contact page, the support box, `og:site_name`, the title suffix, the home page title and the JSON-LD `Organization` all read from this file.
- The site description is the fallback meta description and the footer tagline.
