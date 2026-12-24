// One long shoreline with a station on every frame. uCam moves along it, so 0
// is the lake, 1 the open water by Funkbild, 2 the building site of Funkbild Sync
// and 3 the frequency nobody lists.
export const shore = `
// uFlight is 0 when nothing should move.
// uSwing is the angle of the load on the crane.
uniform float uCam, uLock, uFrame, uFlight, uSwing;

float segment(vec2 p, vec2 a, vec2 b) {
  vec2 along = b - a;
  return distance(p, a + along * clamp(dot(p - a, along) / dot(along, along), 0., 1.));
}

// Dot size for a tower crane. q counts half dots from its foot, so the lattice
// runs along the dots. The arm is at height top and reaches from -arm to back,
// and the mast stands peak above it.
float crane(vec2 q, float top, float arm, float back, float peak) {
  float up = q.y - top;
  float size = 0.;
  if (up > 0. && q.y <= 0.) {
    if (abs(q.x) == 4.) size = .4;
    else if (q.x == abs(mod(q.y, 16.) - 8.) - 4.) size = .32;
  }
  if (q.x >= -arm && q.x <= back && up <= 0. && up >= -6.) {
    if (up == 0. || up == -6.) size = .4;
    else if (-up == abs(mod(q.x, 12.) - 6.)) size = .32;
  }
  vec2 tip = vec2(0, top - peak);
  float stay = min(segment(q, tip, vec2(-arm * .64, top - 6.)), segment(q, tip, vec2(back - 4., top - 6.)));
  float mast = min(segment(q, tip, vec2(-4, top - 6.)), segment(q, tip, vec2(4, top - 6.)));
  size = max(size, max(.3 * step(stay, .72), .42 * step(mast, .8)));
  bool cabin = q.x >= -13. && q.x <= -6. && up >= 2. && up <= 10.;
  bool weight = q.x >= back - 11. && q.x <= back - 1. && up >= 1. && up <= 11.;
  bool base = abs(q.x) <= 11. && q.y >= -3.;
  return cabin || weight || base ? .44 : size;
}

vec4 scene(vec2 p) {
  float w = uSize.x, h = uSize.y;
  float loss = 1. - uLock;
  // A weak signal slips sideways in bands.
  float band = floor(cell.y / 9.);
  float slip = hash(vec2(band, uFrame));
  p.x += loss * step(.62, slip) * (slip - .8) * w * .3;

  bool tall = w < h;
  float horizon = h * .736;
  float span = max(w, h);
  float home = 1. - smoothstep(0., 1., abs(uCam));
  float sun = min(h * .091, w * .144);
  float x0 = (.5 - uCam * 1.1) * w;
  float x2 = (.5 + (2. - uCam) * 1.1) * w;
  float x3 = (.5 + (3. - uCam) * 1.1) * w;
  float eclipse = min(h * .15, w * .22);
  vec2 dark = vec2(x3, h * .33);
  vec4 t = vec4(0);

  // Phones on their side have little sky under the header.
  bool low = !tall && h < 420.;
  // The crane sits on whole dots. Its load hangs from the arm.
  vec2 foot = floor(vec2(x2 + (tall ? .3 : .37) * w, horizon + uPitch) / uPitch) * uPitch;
  float top = -2. * floor((foot.y - h * (tall ? .58 : low ? .34 : .26)) / uPitch);
  float arm = 2. * floor(w * (tall ? .62 : .235) / uPitch);
  float back = 2. * floor(w * (tall ? .13 : .085) / uPitch);
  vec2 trolley = foot + vec2(-arm * .74, top) * uPitch * .5;
  float unit = min(h * (tall ? .0021 : low ? .0034 : .0043), w * .0032);
  float rope = (foot.y - trolley.y) * (tall ? .6 : .52);
  float angle = uSwing + .025 * sin(uTime * .7) * uFlight;
  float loadX = trolley.x + sin(angle) * rope;

  if (p.y < horizon) {
    t.x = star(cell + vec2(floor(uCam * 60.), 0));
    float haze = .45 * exp((p.y - horizon) / (h * .056));
    float relief = mix(.42, 1., home);
    for (int i = 0; i < 3; i++) {
      float below = p.y - horizon
        + ridge(i, p.x + uCam * w * (.45 + float(i) * .2)) * relief;
      if (below > 0.) haze = (.28 - float(i) * .118) * exp(-below / (h * .09));
    }
    // On a tall screen the text reaches down to the hills.
    if (tall) haze *= mix(.4, 1., home);
    t.x = max(t.x, haze * (.76 + grain * .46));

    vec2 d = (p - vec2(x0, h * .26)) / sun;
    if (length(d) < 1. + uPitch / sun) {
      float fall = clamp((d.y + 1.) / 2., 0., 1.);
      t = vec4(0, .53 - .39 * fall * fall, 0, 0);
    }

    float ed = distance(p, dark);
    if (abs(p.x - x3) < w * .7) {
      if (ed < eclipse) t = vec4(0);
      else {
        float angle = atan(p.y - dark.y, p.x - dark.x);
        float flare = 1. + .35 * sin(angle * 5. + 1.) * sin(angle * 3. - uTime * .1);
        float corona = exp(-(ed - eclipse) / (eclipse * .3 * flare));
        t.y = max(t.y, corona * .56);
      }
    }
  } else {
    float depth = (p.y - horizon) / (h - horizon);
    vec2 lake = water(depth, (p.x - w / 2.) / span + uCam * .37);
    float red = glint(p.x - x0, sun, depth, lake.y);
    red = max(red, glint(p.x - x3, eclipse, depth, lake.y));
    red = max(red, glint(p.x - loadX, unit * 17., depth, lake.y));
    t = vec4(lake.x * (1. - red), red > .03 ? .42 * sqrt(red) : 0., 0, 0);
  }

  if (abs(p.x - x2) < w * .6) {
    vec2 q = floor((p - foot) / uPitch * 2. + .5);
    float steel = q.y > 1. ? 0. : crane(q, top, arm, back, tall ? 16. : low ? 14. : 24.);
    if (steel > 0.) t = vec4(0, 0, steel, 0);

    // The red tile of the Funkbild mark, in the units of its artwork.
    vec2 hung = turn(angle) * (p - trolley);
    vec2 at = (hung - vec2(0, rope)) / unit;
    vec2 hook = vec2(0, -36);
    float line = min(segment(at, vec2(0, -rope / unit), hook),
      min(segment(at, hook, vec2(-9.3, -14.)), segment(at, hook, vec2(9.3, -21.2))));
    float wire = .36 * (1. - smoothstep(.3, .8, line * unit / uPitch));
    if (wire > .1) t = vec4(0, 0, wire, 0);
    vec2 edge = abs(vec2(at.x, at.y + at.x * .384)) - vec2(9.33, 10.67);
    if (length(max(edge, 0.)) + min(max(edge.x, edge.y), 0.) < 6.93) {
      float fall = clamp((at.y + 21.) / 42., 0., 1.);
      t = vec4(0, .53 - .24 * fall * fall, 0, 0);
    }
  }

  if (abs(p.x - x3) < w * .9) {
    for (float i = 0.; i < 7.; i++) {
      float size = eclipse * (.62 + .5 * hash(vec2(i, 4.))) * (tall ? .62 : 1.);
      float row = i - 3.;
      vec2 at = dark + eclipse * vec2(row * (tall ? .5 : .82),
        .55 + .5 * hash(vec2(i, 2.)) - row * .16 + .05 * sin(uTime * 1.3 + i * 2.));
      // Each bird beats its wings a few times, then glides. Small ones beat faster.
      float effort = smoothstep(-.35, .15, sin(uTime * .8 + i * 2.4)) * uFlight;
      float down = effort * (.5 - .5 * cos(uTime * (11. - 3.5 * size / eclipse) + i * 1.9));
      vec3 body = magpie(p - at, size, down);
      if (body.x > .5) t = vec4(0, 0, body.y > .5 ? 0. : .54, 0);
      if (body.z > .5) t = vec4(0, 0, 0, .5);
    }
  }

  float noise = hash(cell + uFrame * vec2(3.1, 7.7));
  float bar = exp(-pow(fract(p.y / h - uFrame * .013) - .5, 2.) * 60.);
  float speck = noise * noise * (.34 + .16 * bar);
  // Keep the static thin behind the controls and the hint.
  float quiet = smoothstep(50., 150., p.y)
    * mix(1., smoothstep(.0, .05, abs(p.y / h - .475)), 1. - smoothstep(170., 260., abs(p.x - w / 2.)));
  speck *= mix(.3, 1., quiet);
  t = mix(t, vec4(speck, 0, 0, step(.992, noise) * .4 * step(.5, quiet)), loss * .82);
  return t;
}
`
