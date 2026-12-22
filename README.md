# elster.sh

[Elster Works](https://elster.sh) is a static Astro site with two pages.

The homepage is a shortwave receiver. Each project is a station, and turning the dial moves you along one long shore. [Alloy](https://elster.sh/alloy) has its own page with a small game whose last 12 seconds are always in a buffer you can clip and trim.

## Local development

Run `nix develop` or use direnv to load Node and pnpm.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

## Production

GitHub Actions deploys pushes to `main` to [elster.sh](https://elster.sh). The build runs `pnpm run build`, then `pnpm exec wrangler deploy` publishes the static files in `dist/`.

To check a change locally, run `pnpm typecheck`, `pnpm lint`, and `pnpm run build`.

## How it fits together

| Path                   | What it does                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `src/print`            | Prints a scene as halftone dots with WebGL2. A scene is a GLSL function that returns the dot size for each of four inks. |
| `src/home/shore.ts`    | The shore. `uCam` runs from 0 at the lake to 2 at the last station.                                                      |
| `src/home/receiver.ts` | Tuning by drag, wheel, keyboard and link.                                                                                |
| `src/home/sound.ts`    | The optional soundtrack, one program per station.                                                                        |
| `src/alloy`            | The flight, its replay buffer and the trimmer.                                                                           |

To add a station, add a `.station` section with `data-khz` to `src/pages/index.astro`, list it on the scale, draw it in `shore.ts` and give it a program in `sound.ts`. Stations must stay in order of frequency. A station that is missing from the scale still works, but nobody will know it is there.

Funkbild's logo in `src/pages/index.astro` is a copy of `icons/mark.svg` in [alloy-brand](https://github.com/elster-works/alloy-brand), so change both together.

Without JavaScript the stations stack into a plain page. Without WebGL2 the text and controls work on an empty background. With reduced motion the dial jumps and nothing moves by itself.

## Alloy page

`src/pages/alloy.astro` pins the release in `version`. Update it when Alloy ships, along with the note about the release candidate.

The screenshots in `public/alloy` come from a real Alloy server filled with clips recorded from this site. The Sync screenshots are from [alloy-sync](https://github.com/elster-works/alloy-sync/tree/main/docs/images). The icon and wordmark are from [alloy-brand](https://github.com/elster-works/alloy-brand).

## Brand assets

The pinned `@elster-works/brand` dependency supplies Orbit, Mono, the magpie, favicon, Orbit license and [color tokens](https://github.com/elster-works/brand/tree/main/tokens). Astro embeds both web fonts and the light-background mark, then generates `/magpie.svg` and `/fonts/ElsterOrbit-OFL.txt`. `src/print/magpie.ts` holds the magpie taken apart, so its wings can beat in the last scene. The header draws the same parts and holds still. If the brand artwork changes, change it there too. We keep a copy of the brand favicon in `public/favicon.svg` so T3 Code can find it before the site is built.

Edit shared artwork and font sources in [elster-works/brand](https://github.com/elster-works/brand). To pick up a new revision, replace `<commit>` below with its full commit SHA and commit the updated manifest, lockfile and any favicon changes together.

```sh
pnpm add "@elster-works/brand@https://codeload.github.com/elster-works/brand/tar.gz/<commit>"
cp node_modules/@elster-works/brand/assets/favicon.svg public/favicon.svg
pnpm run build
```

## Typography

The titles on the homepage use Orbit Light (300) and the text uses Regular (400). The first title has 0.58em tracking. Alloy's page uses Mona Sans, like the app. During local development, visit `/?type=orbit` to adjust the title weight and spacing. Press H to hide or restore the controls. Changes are temporary. Set `--title-weight` and `--tracking` in `src/home/home.css` to change the defaults.

The experimental faces in the comparison stay local to this project. To regenerate the preview serif, run `python3 scripts/fonts.py` with FontTools and Brotli installed.
