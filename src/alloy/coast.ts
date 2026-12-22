// The magpie over the water. uStage is the top and height of the play area.
export const coast = `
uniform vec2 uStage;
uniform float uScroll, uText;
uniform vec4 uMagpie;
uniform vec3 uMoon;
uniform vec4 uGlints[24];
uniform vec4 uTowers[6];

// A radio mast standing on the origin. Returns the size of its dots.
float mast(vec2 p, float height, float base) {
  float up = -p.y / height;
  if (up < -.01 || up > 1.02) return 0.;
  float half_ = mix(base, .5, pow(max(0., up), .7));
  float bay = base * 2.6;
  float saw = abs(mod(-p.y / bay, 2.) - 1.) * 2. - 1.;
  float d = min(abs(abs(p.x) - half_), abs(p.x - saw * half_) + .25 * uPitch);
  return .46 * (1. - smoothstep(.35, .75, d / uPitch));
}

vec4 scene(vec2 p) {
  float w = uSize.x, h = uStage.y;
  // Masts fade out before they pass behind the text.
  float clear = smoothstep(uText, uText + h * .16, p.x);
  float horizon = uStage.x + h * .8;
  vec4 t = vec4(0);
  if (p.y < horizon) {
    t.x = star(cell + vec2(floor(uScroll * 5.), 0));
    vec2 d = (p - uMoon.xy) / uMoon.z;
    bool moon = length(d) < 1. + uPitch / uMoon.z;
    if (moon) {
      float fall = clamp((d.y + 1.) / 2., 0., 1.);
      t = vec4(0, .53 - .42 * fall * fall, 0, 0);
    }
    float haze = .42 * exp((p.y - horizon) / (h * .06));
    for (int i = 0; i < 3; i++) {
      float drift = p.x + uScroll * h * (.05 + float(i) * .07);
      float rise = ridge(i, drift * .8 + float(i) * 311.) * .8 + h * .012 * float(3 - i);
      float below = p.y - horizon + rise;
      if (below > 0.) haze = (.3 - float(i) * .1) * exp(-below / (h * .1));
      if (below > 0.) t.y = 0.;
    }
    t.x = moon && t.y > 0. ? 0. : max(t.x, haze * (.76 + grain * .46));
    for (int i = 0; i < 6; i++) {
      vec2 foot = vec2(uTowers[i].x, horizon);
      if (uTowers[i].z < .5 || abs(p.x - foot.x) > h * .12) continue;
      float steel = mast(p - foot, horizon - uTowers[i].y, h * .02) * clear;
      if (steel > .04) t = vec4(steel * .9, 0, 0, 0);
      if (distance(p, uTowers[i].xy) < uPitch * 1.7) t = vec4(0, 0, 0, .54 * clear);
    }
  } else {
    float depth = min(1., (p.y - horizon) / (uSize.y - horizon));
    vec2 lake = water(depth * .8, (p.x - w / 2.) / max(w, h) + uScroll * .12);
    float light = glint(p.x - uMoon.x, uMoon.z * .8, depth, lake.y);
    t = vec4(lake.x * (1. - light), light > .03 ? .42 * sqrt(light) : 0., 0, 0);
  }
  for (int i = 0; i < 24; i++) {
    if (uGlints[i].z < .02) continue;
    vec2 d = abs(p - uGlints[i].xy) / uPitch;
    float beat = .5 + .5 * sin(uTime * 5. + uGlints[i].w * 1.3);
    float reach = 2.6 + beat + (1. - uGlints[i].z) * 5.;
    float arm = min(d.x, d.y) < .3 ? 1. - max(d.x, d.y) / reach : 0.;
    float shine = d.x + d.y < 1.3 ? .54 : max(0., arm) * .42;
    if (shine > 0.) t.z = max(t.z, shine * uGlints[i].z);
  }
  vec2 q = turn(-uMagpie.z) * (p - uMagpie.xy);
  q.y *= 1. + .16 * uMagpie.w * sin(uTime * 17.);
  float wide = h * .2;
  vec3 body = magpie(q, wide, 0.);
  if (body.x > .5) t = vec4(0, 0, body.y > .5 ? .1 : .54, 0);
  if (body.z > .5) t = vec4(0, 0, 0, .54);
  return t;
}
`
