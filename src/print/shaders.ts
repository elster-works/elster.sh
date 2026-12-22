import { POSES } from "./magpie"

export const vertex = `#version 300 es
void main() {
  gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1);
}`

export const ink = `#version 300 es
precision highp float;
uniform sampler2D uTone;
uniform float uHeight, uScale, uPitch;
uniform vec3 uPaper, uInkA, uInkB, uInkC, uInkD, uDisc;
out vec4 color;
void main() {
  vec2 p = vec2(gl_FragCoord.x, uHeight - gl_FragCoord.y) / uScale;
  float row = floor(p.y * 2. / uPitch);
  vec4 cover = vec4(0);
  for (float i = -1.; i < 3.; i++) {
    float r = row + i;
    float offset = mod(r, 2.) * .5;
    float c = max(0., floor(p.x / uPitch - offset + .5));
    float d = distance(p, vec2(c + offset, r * .5) * uPitch);
    vec4 size = r < 0. ? vec4(0) : texelFetch(uTone, ivec2(c, r), 0);
    cover = max(cover, clamp((size * uPitch - d) * uScale + .5, 0., 1.) * step(.001, size));
  }
  // Trim the dots around the disc to a clean edge.
  float rim = distance(p, uDisc.xy) - uDisc.z;
  if (rim < uPitch * 1.6) cover.y *= clamp(.5 - rim * uScale, 0., 1.);
  vec3 printed = mix(mix(uPaper, uInkA, cover.x), uInkB, cover.y);
  color = vec4(mix(mix(printed, uInkC, cover.z), uInkD, cover.w), 1);
}`

// Scenes define scene(p), where p is in CSS pixels from the top left. They
// return the radius of the dot for each ink as a fraction of the pitch.
export const common = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform float uPitch, uTime;
uniform sampler2D uBird;
out vec4 tone;
vec2 cell;
float grain;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
mat2 turn(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, s, -s, c);
}

vec4 scene(vec2 p);
void main() {
  cell = floor(gl_FragCoord.xy);
  grain = hash(cell + 7.);
  tone = scene(vec2(cell.x + mod(cell.y, 2.) * .5, cell.y * .5) * uPitch);
  tone *= step(.28 / uPitch, tone);
}

// Ridge heights in fractions of the frame, from left to right.
const float RIDGE[63] = float[63](
  .13, .11, .15, .1, .075, .086, .04, .05, .026, .033, .01,
  .026, .04, .05, .09, .08, .12, .1, .165, .14, .18,
  .22, .19, .17, .12, .1, .061, .04, .024, .012, 0., 0., 0., 0., .02,
  .03, .065, .06, .1, .12, .11, .16,
  .155, .105, .09, .06, .025, .018, 0., 0., 0., 0., 0., 0., 0., 0., 0., .02,
  .04, .05, .075, .09, .11);

float ridge(int layer, float x) {
  float at = abs(mod(x / uSize.x + 1., 2.) - 1.) * 19.999;
  int i = int(at) + layer * 21;
  float base = mix(RIDGE[i], RIDGE[i + 1], fract(at));
  float crags = sin(x / 8.) * 3. + sin(x / 19.) * 5. + sin(x * .57) * 2.;
  return base * uSize.y + min(1., base * 12.) * crags;
}

float star(vec2 at) {
  float pick = hash(at + 91.);
  float size = (.3 + pow(hash(at + 17.), 4.)) / uPitch;
  return pick < uPitch * uPitch / 8400. ? size : 0.;
}

// Returns the ink for the water and how strongly it ripples at this dot.
vec2 water(float depth, float u) {
  float swell = 22. * log(depth + .16) - uTime * .88;
  float wave = sin(swell + 2. * sin(20. * u + depth * 17. - uTime * .29)
    + sin(51. * u - 11. * depth + uTime * .42));
  float ripple = sin(137. * depth - uTime * 1.65
    + sin(67. * u + uTime * .58) * 2. + sin(23. * u + depth * 9.));
  float size = (.12 + .34 * pow((wave + 1.) / 2., 4.) + .11 * ripple
    + .12 * exp(-depth * 14.)) * (1. - pow(depth, .7));
  return vec2(max(0., size) * (.76 + grain * .46), .5 + .5 * ripple);
}

// Light from a source of the given radius, broken up by the ripples.
float glint(float x, float radius, float depth, float ripple) {
  float spread = (.36 + depth * .75) * (grain + .4);
  return max(0., 1. - abs(x) / radius / spread) * ripple * (1. - depth * .78);
}

// Coverage of the magpie, its wing cut and its eye. The bird is size wide and
// down goes from 0 with its wings up to 1 with its wings down.
vec3 magpie(vec2 p, float size, float down) {
  vec2 uv = p / size * .875 + vec2(.5, .411);
  if (min(uv.x, uv.y) < 0. || max(uv.x, uv.y) > 1.) return vec3(0);
  return smoothstep(.35, .65, textureLod(uBird, vec2((uv.x + floor(down * ${POSES - 1}. + .5)) / ${POSES}., uv.y), 0.).rgb);
}
`
