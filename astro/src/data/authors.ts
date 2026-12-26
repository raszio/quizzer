// Personal profiles of Artigo authors, by the name in an Artigo's author field
// (schema.org sameAs). An author not listed gets a name only, e.g.:
//   'Maria Silva': { profiles: ['https://www.linkedin.com/in/mariasilva/'] },
export const authors: Record<string, { profiles: string[] }> = {};
