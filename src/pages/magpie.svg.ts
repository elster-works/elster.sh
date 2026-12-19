import magpie from "@elster-works/brand/assets/magpie-on-dark.svg?raw"
import type { APIRoute } from "astro"

export const GET: APIRoute = () =>
  new Response(magpie, { headers: { "Content-Type": "image/svg+xml" } })
