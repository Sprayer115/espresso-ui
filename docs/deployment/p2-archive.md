# P2 Prototype Archive

## Source and build provenance

- Source commit: `84c4ddf0d270da3a0e47991eb713c1d48849a3b6` (annotated tag `p2-prototype`).
- The snapshot was built **before any P3 source changes** in an isolated detached worktree.
- Build: `pnpm exec tsc -b && pnpm exec vite build --base=/p2/ --outDir <fresh-staging-directory> --emptyOutDir`.
- Actual local build runtime: Node `v26.13.1`, pnpm `12.23.0`, lockfile respected. The GitHub Pages workflow separately uses Node 22 and pnpm 10.
- Only the built application HTML and JS/CSS assets were copied to `public/p2/`.

## Frozen file hashes (SHA-256)

| File | SHA-256 |
| --- | --- |
| `public/p2/index.html` | `9280d6a450e192bb903e845817d962a11a755b8d6f147e9dbdf729412250d207` |
| `public/p2/assets/index-BY8oXqFT.css` | `67ee3e2b8b4b7bbcbd667dbb07398262373c50183ffec32babdf90d7e49af5ef` |
| `public/p2/assets/index-CmUIxdoS.js` | `bfe5681af54d322d3afd14a5ea539659219a5f9ab934bab98d94f5aff6854952` |

The JS and CSS are the unmodified P2 build output. The HTML has one explicit post-build addition: an external, keyboard-focusable `v2 · P2 Baseline ↔ v3 · P3 Redesign` navigation outside the 656×328 chassis. No OLED content, reducer behavior, controls, or bundled code was changed.

Inter remains loaded from Google Fonts with the original system-font fallback. The original P2 app did not parse scenario query parameters; `/p2/?scenario=…` loads the app but does not select a scenario. Use `T` → Test Controls, exactly as in P2.

## Routing and immutability

Vercel serves `/p2` and `/p2/` from `public/p2/index.html`, ahead of the root SPA fallback. Its asset files live under `/p2/assets/` and use long-lived immutable caching. P3 continues to use its own root assets.

The GitHub Pages workflow builds the root app with its existing `/espresso-ui/` base. During packaging it changes only the **derived** `site/p2/index.html` URLs to `/espresso-ui/p2/`, leaving the canonical Vercel archive and JS/CSS bytes untouched. The Pages HTML therefore has a different URL-bearing hash by design.

After each production build verify that P3 has only copied, never rewritten, the archive:

```sh
test -f dist/p2/index.html
cmp public/p2/index.html dist/p2/index.html
diff -rq public/p2/assets dist/p2/assets
shasum -a 256 public/p2/index.html public/p2/assets/*
```

## Deployment status

GitHub Pages workflow run **47807922072** completed successfully on 2026-12-07 and deployed commit `0f3d4b1` to:

- P3: https://sprayer115.github.io/espresso-ui/
- P2: https://sprayer115.github.io/espresso-ui/p2/

P3, P2 and the archived JS returned HTTP 200. The live P2 JavaScript hash matches the frozen file in this archive. Chromium smoke testing passed original P2 interaction, P3 onboarding/brew/result, and both version links. The optional Vercel preview was not promoted to production and is not required for this release.
