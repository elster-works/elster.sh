// One long shoreline with a station on every frame. uCam moves along it, so 0
// is the lake, 1 the open water by Funkbild and 2 the frequency nobody lists.
export const shore = `
// uFlight is 0 when nothing should move.
uniform float uCam, uLock, uFrame, uFlight;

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
  float eclipse = min(h * .15, w * .22);
  vec2 dark = vec2(x2, h * .33);
  vec4 t = vec4(0);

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
    if (abs(p.x - x2) < w * .7) {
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
    red = max(red, glint(p.x - x2, eclipse, depth, lake.y));
    t = vec4(lake.x * (1. - red), red > .03 ? .42 * sqrt(red) : 0., 0, 0);
  }

  if (abs(p.x - x2) < w * .9) {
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
  t = mix(t, vec4(speck, 0, 0, step(.992, noise) * .4 * step(.5, quiet)), smoothstep(0., 1., loss) * .82);
  return t;
}
`
