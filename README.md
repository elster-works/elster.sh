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

## Typography

Elster Serif is a modified Cormorant Garamond Medium Italic with custom E and W capitals. Its [SIL Open Font License](public/fonts/ElsterSerif-OFL.txt) ships with the site. Elster Mono is an original 5×7 pixel design covering printable ASCII.

The site embeds the checked-in WOFF2 files. After installing the project dependencies, regenerate both fonts with Python, FontTools, Brotli and skia-pathops.

```sh
nix shell --impure --expr 'with import <nixpkgs> {}; python3.withPackages (p: [ p.fonttools p.brotli p.skia-pathops ])' -c python3 scripts/fonts.py
```
