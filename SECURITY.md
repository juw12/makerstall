# Security

Makerstall is a static page. It has no server, no accounts and no stored secrets. It reads public data from
GitHub in your browser and shows text from other people's repos, so the risk that matters is hostile text or
links in that data.

- Data is only ever written to the page as text. Links must be `https`. A Content-Security-Policy blocks inline
  scripts and any script or request outside this site, `api.github.com` and `raw.githubusercontent.com`.
- `tests/core.test.js` holds the hostile samples.

Found a way around it? Please report it privately: **Security** tab of this repo, *Report a vulnerability*.
