import type * as Kit from '../../engine/three-kit';

/**
 * The light the prologue's hands hold: a star-like point of light, drawn with its own shader
 * rather than the arms' toon one. It is shaded the way a camera sees a bright point: a white-hot
 * core, a glare that falls off with the square of the distance, a wider soft glow, and
 * diffraction spikes, worked out in high dynamic range and then compressed, so the core burns
 * white while the glow keeps the era's colour. It is drawn over the hands (glare is in the lens,
 * not in the scene), and it twinkles: it dims and brightens on the prologue's 8 s breath, with
 * a faint quicker scintillation on top. Its lamp follows the twinkle, so the palms dim and
 * brighten with it.
 *
 * It is also the only feedback for the hold: it grows and brightens through the charge, throws
 * embers, and flares at each era, in that era's colour. Sizes are in the arms' units (metres).
 */
export interface Spark {
  /** Put this where the light should be; it carries the lamp that lights the palms. */
  group: Kit.Group;
  /** The canvas's size in device px, so the glare can fade out before the canvas edge. */
  fit(width: number, height: number): void;
  /**
   * `charge` runs 0–3: eras charged so far, with the part of the current one (so 1.5 is
   * halfway from 1999 to 1888). `colour` is the light's colour. `invite` (0–1) brightens it
   * while the pointer or focus is on the light, inviting the press.
   */
  update(seconds: number, charge: number, colour: Kit.Color, invite?: number): void;
}

const COUNT = 90; // embers alive at once, at most
const BREATH = 8; // seconds: the prologue's one rhythm
/** The star's square, in metres: wide enough for its glare and spikes to fade out inside it. */
const SIZE = 0.4;

/** The page behind the prologue (#07090d, global.css), which the light is added onto. */
export const PAGE: readonly [number, number, number] = [7 / 255, 9 / 255, 13 / 255];

const clampCharge = (charge: number) => Math.min(3, Math.max(0, charge));

/**
 * How bright the light is at `seconds` (about 0.2–1.05): dimmest at the start of each 8 s
 * breath, brightest halfway through, with a faint quicker scintillation, like a star.
 */
export function twinkle(seconds: number): number {
  const phase = (((seconds % BREATH) + BREATH) % BREATH) / BREATH;
  const swell = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
  const shimmer =
    (Math.sin(seconds * 5.3) + Math.sin(seconds * 8.9 + 1.7) + Math.sin(seconds * 14.1 + 0.6)) / 3;
  return 0.25 + 0.72 * swell + 0.07 * shimmer;
}

/** The star's size for a charge of 0–3: a quarter larger for each era. */
export const sparkScale = (charge: number): number => 1 + 0.25 * clampCharge(charge);

/** Embers thrown per second for a charge of 0–3: none at rest, a stream at full charge. */
export const emission = (charge: number): number => 30 * clampCharge(charge);

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uColour;    // the era's colour, linear
uniform float uBright;   // the twinkle, the charge and any flare, together
uniform float uSpike;    // how far the spikes reach, as a share of the square
uniform vec2 uViewport;  // the canvas in device px
uniform vec3 uPage;      // the page behind, as the screen shows it
varying vec2 vUv;

// One diffraction spike along x: a hair across, a long exponential tail along.
float spike(vec2 q, float reach) {
  return exp(-abs(q.y) * 170.0) * exp(-abs(q.x) / reach) / (1.0 + 8.0 * abs(q.x));
}

void main() {
  vec2 p = vUv * 2.0 - 1.0; // -1..1 across the square
  float r = length(p);

  // Everything round the point fades to nothing at the edge of the circle inside the square.
  float window = clamp(1.0 - r, 0.0, 1.0);
  window *= window;
  float core = exp(-r * r / 0.00018);                         // the hot point itself
  float glare = window / (1.0 + r * r / 0.0016);              // falls off as 1 / r^2
  float glow = window * exp(-r * r / 0.03);                   // the soft light round it

  // Four long spikes and four short faint ones, each colour reaching a little differently, as
  // diffraction spreads light by wavelength.
  vec2 d = vec2(p.x + p.y, p.y - p.x) * 0.70710678;
  vec3 reach = uSpike * vec3(1.08, 1.0, 0.9);
  vec3 spikes = vec3(0.0);
  for (int c = 0; c < 3; c++) {
    float axial = spike(p, reach[c]) + spike(p.yx, reach[c]);
    float diagonal = spike(d, reach[c] * 0.45) + spike(d.yx, reach[c] * 0.45);
    spikes[c] = axial + 0.35 * diagonal;
  }

  vec3 tint = mix(uColour, vec3(1.0), 0.35);
  vec3 hdr = uBright * (vec3(5.0) * core + uColour * (0.7 * glare + 0.1 * glow) + tint * 2.2 * spikes);

  // The spikes fade out inside the square too, and everything before the canvas edge.
  float square = max(abs(p.x), abs(p.y));
  vec2 px = min(gl_FragCoord.xy, uViewport - gl_FragCoord.xy);
  float fade = smoothstep(1.0, 0.7, square) * smoothstep(0.0, 48.0, min(px.x, px.y));

  // Compress the high range (the core burns to white, the glow keeps its colour). Then add it
  // to the page as light adds, in linear light, and hand the screen only the difference that
  // makes, so faint glare stays faint instead of lifting the dark into a visible grey.
  vec3 light = (1.0 - exp(-hdr)) * fade;
  vec3 page = pow(uPage, vec3(2.2));
  vec3 colour = pow(page + light, vec3(1.0 / 2.2)) - uPage;
  // Alpha 0: the colour is added to whatever is behind, the page included (see the blending).
  gl_FragColor = vec4(colour, 0.0);
}`;

/** A soft round dot for the embers. */
function dot(kit: typeof Kit): Kit.CanvasTexture {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new kit.CanvasTexture(canvas);
}

/** `glow` is the lamp's strength at an average moment of the twinkle. */
export function createSpark(kit: typeof Kit, glow: number): Spark {
  const white = new kit.Color(0xffffff);
  const group = new kit.Group();

  const uniforms = {
    uColour: { value: new kit.Color(0x9fe7f5) },
    uBright: { value: 1 },
    uSpike: { value: 0.1 },
    uViewport: { value: new kit.Vector2(1, 1) },
    uPage: { value: new kit.Vector3(...PAGE) },
  };
  // Light adds: the colour is added to what is under it, and the canvas keeps the alpha it had,
  // so over an empty part of the canvas the light is added to the page itself.
  const adding = {
    blending: kit.CustomBlending,
    blendEquation: kit.AddEquation,
    blendSrc: kit.OneFactor,
    blendDst: kit.OneFactor,
    blendSrcAlpha: kit.ZeroFactor,
    blendDstAlpha: kit.OneFactor,
  } as const;
  const star = new kit.Mesh(
    new kit.PlaneGeometry(SIZE, SIZE),
    new kit.ShaderMaterial({
      uniforms,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      ...adding,
      transparent: true,
      depthTest: false, // glare is in the lens: it lies over the fingers, not behind them
      depthWrite: false,
    }),
  );
  star.renderOrder = 10;
  star.frustumCulled = false;
  group.add(star);

  const lamp = new kit.PointLight(0xffffff, 1, 0, 0);
  group.add(lamp);

  // The embers: positions and colours in buffers; speed and age kept alongside.
  const position = new Float32Array(COUNT * 3);
  const colours = new Float32Array(COUNT * 3);
  const velocity = new Float32Array(COUNT * 3);
  const age = new Float32Array(COUNT).fill(1);
  const life = new Float32Array(COUNT).fill(1);
  const geometry = new kit.BufferGeometry();
  geometry.setAttribute('position', new kit.BufferAttribute(position, 3));
  geometry.setAttribute('color', new kit.BufferAttribute(colours, 3));
  const embers = new kit.Points(
    geometry,
    new kit.PointsMaterial({
      map: dot(kit),
      size: 3, // CSS px, whatever the distance
      sizeAttenuation: false,
      vertexColors: true,
      ...adding,
      blendSrc: kit.SrcAlphaFactor, // the dot's soft edge
      depthWrite: false,
      transparent: true,
      toneMapped: false, // light, like the star: not the scene's tone curve
    }),
  );
  embers.frustumCulled = false;
  embers.renderOrder = 11;
  group.add(embers);

  let next = 0;
  let owed = 0;
  let last = 0;
  let era = 0;
  let flare = 0;
  const throwOne = (speed: number) => {
    const i = next;
    next = (next + 1) % COUNT;
    const a = Math.random() * Math.PI * 2;
    const up = 0.35 + Math.random() * 0.65; // mostly upward, out of the cupped palms
    const out = Math.sqrt(1 - up * up);
    const v = speed * (0.6 + Math.random() * 0.8);
    position.set([0, 0, 0], i * 3);
    velocity.set([Math.cos(a) * out * v, up * v, Math.sin(a) * out * v], i * 3);
    age[i] = 0;
    life[i] = 0.5 + Math.random() * 0.8;
  };

  return {
    group,
    fit(width, height) {
      uniforms.uViewport.value.set(width, height);
    },
    update(seconds, charge, colour, invite = 0) {
      const dt = Math.min(0.1, Math.max(0, seconds - last));
      last = seconds;
      const level = clampCharge(charge);
      // Each era reached flares the star and throws a burst of embers.
      const reached = Math.floor(level + 1e-6);
      if (reached > era) {
        flare = 1;
        for (let k = 0; k < 24; k++) throwOne(0.3);
      }
      era = reached;
      flare = Math.max(0, flare - dt * 2.2);

      const t = twinkle(seconds);
      const bright = (t + 0.2 * level + 0.9 * flare + 0.25 * invite) * (1 + 0.08 * level);
      star.scale.setScalar(sparkScale(level) * (1 + 0.2 * flare));
      uniforms.uColour.value.copy(colour);
      uniforms.uBright.value = bright;
      uniforms.uSpike.value = 0.04 + 0.08 * t + 0.02 * level + 0.06 * flare;

      // The lamp is paler than the star, so the palms still read as skin in its light, and it
      // dims and brightens with the twinkle.
      lamp.color.copy(colour).lerp(white, 0.45);
      lamp.intensity = glow * (0.2 + 0.7 * t + 0.4 * flare + 0.1 * invite) * (1 + 0.15 * level);

      owed += emission(level) * dt;
      while (owed >= 1) {
        throwOne(0.09 + 0.05 * level);
        owed -= 1;
      }
      for (let i = 0; i < COUNT; i++) {
        const k = i * 3;
        if (age[i]! >= life[i]!) {
          colours[k] = colours[k + 1] = colours[k + 2] = 0; // spent: black adds nothing
          continue;
        }
        age[i]! += dt;
        velocity[k + 1]! += 0.05 * dt; // the heat lifts them
        for (let c = 0; c < 3; c++) {
          velocity[k + c]! *= 1 - 1.4 * dt; // and the air slows them
          position[k + c]! += velocity[k + c]! * dt;
        }
        // Hot and pale when thrown, cooling to the era's colour as they fade.
        const left = Math.max(0, 1 - age[i]! / life[i]!);
        const pale = 0.6 * left;
        colours[k] = left * (colour.r * (1 - pale) + pale);
        colours[k + 1] = left * (colour.g * (1 - pale) + pale);
        colours[k + 2] = left * (colour.b * (1 - pale) + pale);
      }
      geometry.attributes.position!.needsUpdate = true;
      geometry.attributes.color!.needsUpdate = true;
    },
  };
}
