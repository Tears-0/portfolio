import type * as Kit from '../../engine/three-kit';

/**
 * The prologue arms' toon look, after MMD (MikuMikuDance): a hard two-tone ramp (lit and
 * shadow, nothing in between), so the shading reads as flat 2D paint and hides the model's
 * surface detail; a dark edge line of constant width on screen round the silhouette and
 * between the fingers; and a fade to nothing with distance from the light, so the arms run back
 * into the page's darkness and no end of the model is ever seen.
 *
 * three.js toon materials, extended with a few lines of shader code (onBeforeCompile). Every
 * number they read lives in `uniforms`, which the arms update as the spark moves.
 */

/** The ramp's two tones (of 255): shadow and lit. A single hard step, as MMD's toon does. */
export const BANDS = [96, 255] as const;

/**
 * How visible a point is at `distance` from the spark: fully inside `near`, gone beyond `far`,
 * with a smooth (smoothstep) fall between, as the shader computes it.
 */
export function fadeAt(distance: number, near: number, far: number): number {
  const t = Math.min(1, Math.max(0, (distance - near) / (far - near)));
  return 1 - t * t * (3 - 2 * t);
}

/** What three.js hands to onBeforeCompile: the shader's source, and its uniforms to add to. */
interface ShaderSource {
  uniforms: Record<string, { value: unknown }>;
  vertexShader: string;
  fragmentShader: string;
}

export interface ToonSet {
  /** A toon material of this colour, sharing the set's fade. */
  toon(colour: number): Kit.MeshToonMaterial;
  /** The edge line's material. */
  ink: Kit.MeshBasicMaterial;
  uniforms: {
    /** The spark's position in world space. */
    light: { value: Kit.Vector3 };
    /** Fully visible within this distance of the spark (world units)… */
    near: { value: number };
    /** …and gone into the background beyond this one. */
    far: { value: number };
    /** The edge line's width in CSS px, and the canvas size it is measured against. */
    edge: { value: number };
    resolution: { value: Kit.Vector2 };
  };
}

const WORLD_VARYING = 'varying vec3 vAnimeWorld;';
const FADE_UNIFORMS = `
uniform vec3 uAnimeLight;
uniform float uAnimeNear;
uniform float uAnimeFar;
${WORLD_VARYING}`;
/**
 * The fade, last of all: toward transparent rather than toward the page's colour, so the page
 * shows through as the arms fade, and so does anything on it (the readout above the hands lies
 * under the arms' far end). The canvas's alpha is premultiplied, so the colour fades with it.
 */
const FADE = `
  float animeFade = 1.0 - smoothstep(uAnimeNear, uAnimeFar, distance(vAnimeWorld, uAnimeLight));
  gl_FragColor = vec4(gl_FragColor.rgb * animeFade, animeFade);`;
const RECORD_WORLD = `
  #include <project_vertex>
  vAnimeWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`;

export function createToonSet(kit: typeof Kit, inkColour: number): ToonSet {
  const ramp = new kit.DataTexture(new Uint8Array(BANDS), BANDS.length, 1, kit.RedFormat);
  ramp.minFilter = kit.NearestFilter;
  ramp.magFilter = kit.NearestFilter;
  ramp.generateMipmaps = false;
  ramp.needsUpdate = true;

  const uniforms: ToonSet['uniforms'] = {
    light: { value: new kit.Vector3() },
    near: { value: 1 },
    far: { value: 2 },
    edge: { value: 1.4 },
    resolution: { value: new kit.Vector2(1, 1) },
  };
  const shared = (shader: ShaderSource) => {
    shader.uniforms.uAnimeLight = uniforms.light;
    shader.uniforms.uAnimeNear = uniforms.near;
    shader.uniforms.uAnimeFar = uniforms.far;
  };

  const toon = (colour: number) => {
    const material = new kit.MeshToonMaterial({ color: colour, gradientMap: ramp });
    material.onBeforeCompile = (shader: ShaderSource) => {
      shared(shader);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${WORLD_VARYING}`)
        .replace('#include <project_vertex>', RECORD_WORLD);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${FADE_UNIFORMS}`)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${FADE}`);
    };
    return material;
  };

  // The edge: the same skinned mesh drawn again from inside, pushed out on screen along its
  // normals by a fixed number of pixels, so the line is the same weight near and far, as in MMD.
  const ink = new kit.MeshBasicMaterial({ color: inkColour, side: kit.BackSide });
  ink.onBeforeCompile = (shader: ShaderSource) => {
    shared(shader);
    shader.uniforms.uAnimeEdge = uniforms.edge;
    shader.uniforms.uAnimeResolution = uniforms.resolution;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${WORLD_VARYING}\nuniform float uAnimeEdge;\nuniform vec2 uAnimeResolution;`,
      )
      .replace(
        '#include <project_vertex>',
        `${RECORD_WORLD}
  vec3 animeNormal = normalize(normalMatrix * objectNormal);
  vec2 animeOut = (projectionMatrix * vec4(animeNormal, 0.0)).xy;
  animeOut = length(animeOut) > 0.0 ? normalize(animeOut) : vec2(0.0);
  gl_Position.xy += animeOut * gl_Position.w * uAnimeEdge * 2.0 / uAnimeResolution;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FADE_UNIFORMS}`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${FADE}`);
  };

  return { toon, ink, uniforms };
}
