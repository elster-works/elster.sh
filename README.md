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
