import favicon from "@elster-works/brand/assets/favicon.svg?raw"
import dark from "@elster-works/brand/assets/magpie-on-dark.svg?raw"
import type { APIRoute } from "astro"

export function getStaticPaths() {
  return Object.entries({ favicon, magpie: dark }).map(([asset, svg]) => ({
    params: { asset },
    props: { svg },
  }))
}

export const GET: APIRoute = ({ props }) =>
  new Response(props.svg, { headers: { "Content-Type": "image/svg+xml" } })
