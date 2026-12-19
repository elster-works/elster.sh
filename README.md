# elster.sh

[Elster Works](https://elster.sh) is a static Astro site. The lake is drawn with Canvas and the optional soundtrack runs in Web Audio.

## Local development

Run `nix develop` or use direnv to load Node and pnpm.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

## Production

GitHub Actions deploys pushes to `main` to [elster.sh](https://elster.sh). The build runs `pnpm run build`, then `pnpm exec wrangler deploy` publishes the static files in `dist/`.

To check a change locally, run `pnpm typecheck`, `pnpm lint`, and `pnpm run build`.

## Brand assets

The pinned `@elster-works/brand` dependency supplies Orbit, Mono, the magpie, favicon, Orbit license and [color tokens](https://github.com/elster-works/brand/tree/main/tokens). Astro embeds both web fonts and the light-background mark, then generates `/magpie.svg` and `/fonts/ElsterOrbit-OFL.txt`. We keep a copy of the brand favicon in `public/favicon.svg` so T3 Code can find it before the site is built.

Edit shared artwork and font sources in [elster-works/brand](https://github.com/elster-works/brand). To pick up a new revision, replace `<commit>` below with its full commit SHA and commit the updated manifest, lockfile and any favicon changes together.

```sh
pnpm add "@elster-works/brand@https://codeload.github.com/elster-works/brand/tar.gz/<commit>"
cp node_modules/@elster-works/brand/assets/favicon.svg public/favicon.svg
pnpm run build
```

## Typography

The title uses Orbit Light (300) with 0.58em tracking. About uses Regular (400). During local development, visit `/?type=orbit` to adjust the title weight and spacing. Press H to hide or restore the controls. Changes are temporary. Set `--title-weight` and `--tracking` in `src/style.css` to change the defaults.

The experimental faces in the comparison stay local to this project. To regenerate the preview serif, run `python3 scripts/fonts.py` with FontTools and Brotli installed.
