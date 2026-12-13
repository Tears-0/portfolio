import modelsUrl from '../../assets/models/room/room.bin?url';
import type { Stage3D } from '../../engine/stage3d';
import type * as Kit from '../../engine/three-kit';
import { glarePixels, linearHex } from '../cosmos/glare';
import { seeded } from '../cosmos/sky';
import { sunSize, type Shot } from './camera';
import {
  PALETTE,
  SCREEN,
  SHADE,
  SKY_STOPS,
  SKY_Z,
  SOLIDS,
  SUN,
  facesOf,
  isLit,
  isModelled,
  linear,
  skyAt,
  type Solid,
} from './model';

/**
 * Act III's room in toon-shaded 3D, in the shared WebGL canvas (stage3d). The walls, the window
 * and the world outside are model.ts's plain solids. The furniture and everything on it are
 * modelled in Blender (scripts/models/room.py) and stand where model.ts's solids do, which show
 * instead if the models do not load. All of it is drawn one way: every face one of two flat tones
 * (lit or shadow, exactly as the still drawing has them), a dark edge line of constant screen
 * width round every object (the arms' technique: the object drawn again from inside, pushed out
 * along its corner normals), and the noon outside. Whatever stands still is one mesh and one edge
 * mesh for the solids and the same for the models; the curtain (it sways), the monitor's
 * screensaver, the light on the floor, the dust in the beam, the sun and the sky are their own.
 */
export interface Room3D {
  /** Draws the room from `shot`; `screen` is the monitor's brightness, 0–1. */
  render(shot: Shot, seconds: number, screen: number): void;
  /** The canvas changed size. */
  layout(): void;
  /** Compiles and uploads everything while the page is idle, before the room first shows. */
  warm(): Promise<void>;
}

/** The edge line's width, CSS px. */
const EDGE = 1.5;

interface Buffers {
  position: number[];
  normal: number[];
  colour: number[];
}

/**
 * Appends a solid's faces as triangles: each in its flat tone, or with its corner normals for the
 * edge. The sun never moves, so the tones are worked out here once and no light is: a lit shader
 * takes integrated graphics about 300 ms to prepare, in one stall (R8's trace, 12 Dec 2026).
 */
function append(into: Buffers, solid: Solid, edge: boolean) {
  const full = linear(solid.colour);
  for (const face of facesOf(solid)) {
    const colour = isLit(face.normal) ? full : full.map((c) => c * SHADE);
    for (let i = 1; i + 1 < face.points.length; i++) {
      for (const k of [0, i, i + 1]) {
        into.position.push(...face.points[k]!);
        if (edge) into.normal.push(...face.corners[k]!);
        else into.colour.push(...colour);
      }
    }
  }
}

function geometry(kit: typeof Kit, buffers: Buffers): Kit.BufferGeometry {
  const g = new kit.BufferGeometry();
  g.setAttribute('position', new kit.BufferAttribute(new Float32Array(buffers.position), 3));
  for (const [name, list] of [
    ['normal', buffers.normal],
    ['color', buffers.colour],
  ] as const)
    if (list.length) g.setAttribute(name, new kit.BufferAttribute(new Float32Array(list), 3));
  return g;
}

const empty = (): Buffers => ({ position: [], normal: [], colour: [] });

/**
 * The screensaver: the star map in miniature, its rings turning (the innermost once a minute). The
 * rings are a still picture and the stars are points that turn as groups: redrawing the picture
 * and sending it to the graphics card, as this did at first, stalled integrated graphics for 30 ms
 * five times a second (R8's trace, 12 Dec 2026).
 */
function screensaver(kit: typeof Kit) {
  const [w, h] = [320, 182];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = PALETTE.screen;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(159,231,245,0.22)';
  ctx.lineWidth = 1;
  for (let r = 1; r <= 4; r++) {
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, r * 30, r * 13, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 3.5, 0, Math.PI * 2);
  ctx.fill();
  const texture = new kit.CanvasTexture(canvas);
  texture.colorSpace = kit.SRGBColorSpace;
  const picture = new kit.MeshBasicMaterial({ map: texture, toneMapped: false });
  const group = new kit.Group();
  group.add(new kit.Mesh(new kit.PlaneGeometry(SCREEN.width, SCREEN.height), picture));

  const random = seeded(2999);
  const stars = Array.from({ length: 46 }, () => ({
    ring: 1 + Math.floor(random() * 4),
    angle: random() * Math.PI * 2,
    size: random() < 0.15 ? 2 : 1,
  }));
  const px = SCREEN.width / w;
  const white = new kit.Color('#cfeefe');
  const materials = [1, 2].map(
    (size) =>
      new kit.PointsMaterial({
        color: white,
        size: size * px * 2,
        transparent: true,
        toneMapped: false,
      }),
  );
  // Each ring is a circle of stars, turned and then flattened into its ellipse by its parent.
  const rings = [1, 2, 3, 4].map((ring) => {
    const flat = new kit.Group();
    flat.scale.set(ring * 30 * px, ring * 13 * px, 1);
    flat.position.z = 0.0015; // just off the glass
    const turning = new kit.Group();
    materials.forEach((material, i) => {
      const at = stars
        .filter((s) => s.ring === ring && s.size === i + 1)
        .flatMap((s) => [Math.cos(s.angle), -Math.sin(s.angle), 0]);
      if (!at.length) return;
      const g = new kit.BufferGeometry();
      g.setAttribute('position', new kit.BufferAttribute(new Float32Array(at), 3));
      turning.add(new kit.Points(g, material));
    });
    flat.add(turning);
    group.add(flat);
    return turning;
  });

  return {
    group,
    draw(seconds: number, brightness: number) {
      rings.forEach((ring, i) => (ring.rotation.z = -((seconds / 60) * Math.PI * 2) / (i + 1)));
      picture.color.setScalar(brightness);
      for (const material of materials) material.color.copy(white).multiplyScalar(brightness);
    },
  };
}

/** The Blender models: a gzipped GLB of four meshes, or null where they cannot load. */
async function loadModels(kit: typeof Kit): Promise<Map<string, Kit.Mesh> | null> {
  try {
    const { body, ok } = await fetch(modelsUrl);
    if (!ok || !body) return null;
    const glb = await new Response(body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const { scene } = await new kit.GLTFLoader().parseAsync(glb, '');
    const meshes = new Map<string, Kit.Mesh>();
    scene.traverse((node) => {
      if ((node as Kit.Mesh).isMesh) meshes.set(node.name, node as Kit.Mesh);
    });
    return ['still', 'still-ink', 'sway', 'sway-ink'].every((n) => meshes.has(n)) ? meshes : null;
  } catch {
    return null;
  }
}

export async function createRoom3D(stage: Stage3D): Promise<Room3D> {
  const { kit } = stage;
  const models = await loadModels(kit);
  const scene = new kit.Scene();
  const camera = new kit.PerspectiveCamera(50, 1, 0.03, 9000);

  // The two flat tones are in the vertex colours already (append).
  const toon = new kit.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

  // The edge: the solids again, from inside, pushed out on screen along their corner normals.
  const resolution = { value: new kit.Vector2(1, 1) };
  // `behind` sets the line's depth back by as many metres, so the solid hides all but its outline.
  const inked = (behind: number) => {
    const material = new kit.MeshBasicMaterial({ color: PALETTE.line, side: kit.BackSide });
    material.toneMapped = false;
    material.userData.behind = { value: behind };
    material.onBeforeCompile = inkShader;
    return material;
  };
  const inkShader: Kit.MeshBasicMaterial['onBeforeCompile'] = function (
    this: Kit.MeshBasicMaterial,
    shader,
  ) {
    shader.uniforms.uEdge = { value: EDGE };
    shader.uniforms.uBehind = this.userData.behind;
    shader.uniforms.uResolution = resolution;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uEdge;\nuniform float uBehind;\nuniform vec2 uResolution;',
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
  vec2 edgeOut = (projectionMatrix * vec4(normalize(normalMatrix * normal), 0.0)).xy;
  edgeOut = length(edgeOut) > 0.0 ? normalize(edgeOut) : vec2(0.0);
  gl_Position.xy += edgeOut * gl_Position.w * uEdge * 2.0 / uResolution;
  vec4 set = projectionMatrix * (mvPosition - vec4(0.0, 0.0, uBehind, 0.0));
  gl_Position.z = set.z / set.w * gl_Position.w;`,
      );
  };
  const ink = inked(0);

  // The static room and outside: one mesh, one edge mesh.
  const body = empty();
  const edges = empty();
  const curtainBody = empty();
  const curtainEdges = empty();
  for (const solid of SOLIDS) {
    if (solid.part === 'screen' || solid.part === 'patch') continue;
    if (models && isModelled(solid)) continue;
    const [b, e] = solid.part === 'curtain' ? [curtainBody, curtainEdges] : [body, edges];
    append(b, solid, false);
    if (solid.ink !== false) append(e, solid, true);
  }
  scene.add(new kit.Mesh(geometry(kit, body), toon));
  scene.add(new kit.Mesh(geometry(kit, edges), ink));

  // The models: their corners carry their colour (as sRGB) and, in the alpha, how they face the
  // light, so a round thing's shadow has a clean edge between the same two tones.
  const modelled = new kit.MeshBasicMaterial({ toneMapped: false });
  modelled.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 color;\nvarying vec4 vTone;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n  vTone = vec4(mix(pow((color.rgb + 0.055) / 1.055, vec3(2.4)), color.rgb / 12.92, step(color.rgb, vec3(0.04045))), color.a);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vTone;')
      .replace(
        '#include <color_fragment>',
        `float facing = vTone.a - 0.502;
  float soft = max(fwidth(facing), 1e-4);
  diffuseColor.rgb = vTone.rgb * mix(${SHADE.toFixed(2)}, 1.0, smoothstep(-soft, soft, facing));`,
      );
  };
  const placed = (name: string, material: Kit.MeshBasicMaterial) => {
    const mesh = models!.get(name)!;
    mesh.removeFromParent(); // it keeps its own scale, which undoes the file's packing
    mesh.material = material;
    return mesh;
  };
  if (models) scene.add(placed('still', modelled), placed('still-ink', ink));

  // The curtain sways from its rod: one slow swing every 9 s.
  const rodY = 2.39;
  const rodZ = 0.12;
  const curtain = new kit.Group();
  curtain.position.set(0, rodY, rodZ);
  const hang = new kit.Group();
  hang.position.set(0, -rodY, -rodZ);
  // Its folds hide one another edge-on, where a line would come and go: their tones draw them.
  if (models) hang.add(placed('sway', modelled), placed('sway-ink', inked(0.09)));
  else {
    hang.add(new kit.Mesh(geometry(kit, curtainBody), toon));
    hang.add(new kit.Mesh(geometry(kit, curtainEdges), ink));
  }
  curtain.add(hang);
  scene.add(curtain);

  // The noon light on the floor.
  const patch = SOLIDS.find((s) => s.part === 'patch');
  if (patch) {
    const p = empty();
    append(p, patch, false);
    const light = new kit.Mesh(
      geometry(kit, p),
      new kit.MeshBasicMaterial({
        color: patch.colour,
        transparent: true,
        opacity: patch.glow ?? 0.4,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    scene.add(light);
  }

  // The monitor's screen.
  const saver = screensaver(kit);
  saver.group.position.set(SCREEN.at[0], SCREEN.at[1], SCREEN.at[2]);
  scene.add(saver.group);

  // Dust drifting in the beam, slowly.
  const random = seeded(500);
  const dust = new Float32Array(90 * 3);
  for (let i = 0; i < 90; i++) {
    dust[i * 3] = -0.7 + random() * 1.3;
    dust[i * 3 + 1] = 0.3 + random() * 1.8;
    dust[i * 3 + 2] = 0.3 + random() * 2.2;
  }
  const dustGeometry = new kit.BufferGeometry();
  dustGeometry.setAttribute('position', new kit.BufferAttribute(dust, 3));
  const mote = new kit.PointsMaterial({
    color: PALETTE.sun,
    size: 0.0035,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    toneMapped: false,
  });
  // Round, and never more than a speck: a point is a square, which showed when one came close.
  mote.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <logdepthbuf_vertex>',
      'gl_PointSize = min(gl_PointSize, 6.0);\n#include <logdepthbuf_vertex>',
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      'diffuseColor.a *= 1.0 - smoothstep(0.25, 0.5, length(gl_PointCoord - 0.5));',
    );
  };
  const motes = new kit.Points(dustGeometry, mote);
  scene.add(motes);

  // The sky: a backdrop far beyond the city, shaded by height.
  const sky = new kit.BufferGeometry();
  const rows = [-3000, ...SKY_STOPS.map(([y]) => y), 9000];
  const colours = rows.map((y) => linear(skyAt(y)));
  const skyPosition: number[] = [];
  const skyColour: number[] = [];
  for (let i = 0; i + 1 < rows.length; i++) {
    const [y0, y1] = [rows[i]!, rows[i + 1]!];
    const [c0, c1] = [colours[i]!, colours[i + 1]!];
    for (const [x, y, c] of [
      [-30000, y0, c0],
      [30000, y0, c0],
      [30000, y1, c1],
      [-30000, y0, c0],
      [30000, y1, c1],
      [-30000, y1, c1],
    ] as const) {
      skyPosition.push(x, y, SKY_Z);
      skyColour.push(...c);
    }
  }
  sky.setAttribute('position', new kit.BufferAttribute(new Float32Array(skyPosition), 3));
  sky.setAttribute('color', new kit.BufferAttribute(new Float32Array(skyColour), 3));
  const skyMesh = new kit.Mesh(
    sky,
    new kit.MeshBasicMaterial({ vertexColors: true, toneMapped: false, depthWrite: false }),
  );
  skyMesh.renderOrder = -2;
  scene.add(skyMesh);

  // The sun: the prologue star's glare, added as light adds, always facing the camera.
  const glare = new kit.DataTexture(
    new Uint8Array(glarePixels(256, linearHex('#fff2d2'), 1.25, 0.13)),
    256,
    256,
  );
  glare.magFilter = kit.LinearFilter;
  glare.minFilter = kit.LinearMipmapLinearFilter;
  glare.generateMipmaps = true;
  glare.colorSpace = kit.SRGBColorSpace;
  glare.needsUpdate = true;
  const sunMesh = new kit.Mesh(
    new kit.PlaneGeometry(1, 1),
    new kit.MeshBasicMaterial({
      map: glare,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      blending: kit.CustomBlending,
      blendEquation: kit.AddEquation,
      blendSrc: kit.SrcAlphaFactor,
      blendDst: kit.OneFactor,
    }),
  );
  sunMesh.position.set(SUN.at[0], SUN.at[1], SUN.at[2]);
  sunMesh.renderOrder = -1;
  scene.add(sunMesh);

  const target = new kit.Vector3();
  return {
    warm: () => stage.warm(scene, camera),
    layout() {
      const { width, height } = stage.size();
      if (!width || !height) return;
      camera.aspect = width / height;
      resolution.value.set(width, height);
      sunMesh.scale.setScalar(sunSize(width, height));
    },
    render(shot, seconds, brightness) {
      camera.position.set(shot.eye[0], shot.eye[1], shot.eye[2]);
      target.set(shot.eye[0] + shot.dir[0], shot.eye[1] + shot.dir[1], shot.eye[2] + shot.dir[2]);
      camera.lookAt(target);
      camera.fov = shot.fov;
      camera.updateProjectionMatrix();
      sunMesh.quaternion.copy(camera.quaternion);
      const swing = (seconds / 9) * Math.PI * 2;
      curtain.rotation.x = 0.018 * Math.sin(swing);
      curtain.rotation.z = 0.006 * Math.sin(swing * 0.7);
      motes.position.set(
        0.04 * Math.sin((seconds / 17) * Math.PI * 2),
        0.06 * Math.sin((seconds / 13) * Math.PI * 2),
        0,
      );
      saver.draw(seconds, brightness);
      stage.render(scene, camera);
    },
  };
}
