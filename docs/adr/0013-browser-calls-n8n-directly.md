# The browser calls N8N directly, with no server layer

N8N holds the Events, Contests, Nominees, Guests and Votes. The site is static, and its pages call N8N webhooks straight from the browser: there is no Worker, function or API of our own in between. The site serves about 30 friends for one night, so a second place to build, deploy and debug costs more than the control it would add.

## Considered options

- **A Cloudflare Worker between the site and N8N**: rejected. It could hide the N8N address, hold a secret and add rate limits, but it is one more part that can fail during the Show, and N8N must check every request anyway.
- **Building the data into the static site**: rejected. This repository is public, Votes change until the Show, and the results must not be readable before the Reveal.

## Consequences

- The N8N address can be read by anyone who opens the published site, so it is not a secret. It is still kept out of this repository.
- Nothing secret can live in the site. The Host types the Show's password, and N8N checks it.
- N8N enforces every rule: one Vote per Guest and Contest, the closing time, known Guests and Nominees. Checks in the browser only help the user.
- A phone number is the only thing that identifies a Guest, so someone who knows a Guest's number could vote as them. We accept this among friends.
- N8N must allow requests from the site's domain (CORS).
- When N8N is down, voting stops. The Show has to load its data early and keep its own copy.
