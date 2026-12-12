import type { Stage3D } from '../../engine/stage3d';
import type * as Kit from '../../engine/three-kit';
import { glareSprite } from '../cosmos/glare';
import { seeded } from '../cosmos/sky';
import { sunSize, type Shot } from './camera';
import {
  LIGHT,
  PALETTE,
  SCREEN,
  SHADE,
  SKY_STOPS,
  SKY_Z,
  SOLIDS,
  SUN,
  facesOf,
  linear,
  skyAt,
  type Solid,
} from './model';

/**
 * Act III's room in toon-shaded 3D, built from model.ts in the shared WebGL canvas (stage3d):
 * every face one of two flat tones (lit or shadow, exactly as the still drawing has them), a dark
 * edge line of constant screen width round every solid (the arms' technique: the solid drawn
 * again from inside, pushed out along its corner normals), and the noon outside. The static
 * solids are one mesh and one edge mesh; the curtain (it sways), the monitor's screensaver, the
 * light on the floor, the dust in the beam, the sun and the sky are their own.
 */
export interface Room3D {
  /** Draws the room from `shot`; `screen` is the monitor's brightness, 0–1. */
  render(shot: Shot, seconds: number, screen: number): void;
  /** The canvas changed size. */
  layout(): void;
}

/** The edge line's width, CSS px. */
const EDGE = 1.5;

interface Buffers {
  position: number[];
  normal: number[];
  colour: number[];
}

/** Appends a solid's faces as triangles: face normals for the shading, or corner normals for the edge. */
function append(into: Buffers, solid: Solid, edge: boolean) {
  const colour = linear(solid.colour);
  for (const face of facesOf(solid)) {
    for (let i = 1; i + 1 < face.points.length; i++) {
      for (const k of [0, i, i + 1]) {
        into.position.push(...face.points[k]!);
        into.normal.push(...(edge ? face.corners[k]! : face.normal));
        into.colour.push(...colour);
      }
    }
  }
}

function geometry(kit: typeof Kit, buffers: Buffers): Kit.BufferGeometry {
  const g = new kit.BufferGeometry();
  g.setAttribute('position', new kit.BufferAttribute(new Float32Array(buffers.position), 3));
  g.setAttribute('normal', new kit.BufferAttribute(new Float32Array(buffers.normal), 3));
  g.setAttribute('color', new kit.BufferAttribute(new Float32Array(buffers.colour), 3));
  return g;
}

const empty = (): Buffers => ({ position: [], normal: [], colour: [] });

/** The screensaver: the star map in miniature, turning once a minute. */
function screensaver(kit: typeof Kit) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 182;
  const ctx = canvas.getContext('2d')!;
  const texture = new kit.CanvasTexture(canvas);
  texture.colorSpace = kit.SRGBColorSpace;
  const random = seeded(2999);
  const stars = Array.from({ length: 46 }, () => ({
    ring: 1 + Math.floor(random() * 4),
    angle: random() * Math.PI * 2,
    size: random() < 0.15 ? 2 : 1,
  }));
  let drawnAt = -1;
  return {
    texture,
    draw(seconds: number) {
      if (seconds - drawnAt < 0.2) return;
      drawnAt = seconds;
      const { width: w, height: h } = canvas;
      ctx.fillStyle = PALETTE.screen;
      ctx.fillRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;
      const turn = (seconds / 60) * Math.PI * 2;
      ctx.strokeStyle = 'rgba(159,231,245,0.22)';
      ctx.lineWidth = 1;
      for (let r = 1; r <= 4; r++) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, r * 30, r * 13, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd27a';
      ctx.beginPath();
      ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cfeefe';
      for (const s of stars) {
        const a = s.angle + turn / s.ring;
        ctx.fillRect(
          cx + Math.cos(a) * s.ring * 30,
          cy + Math.sin(a) * s.ring * 13,
          s.size,
          s.size,
        );
      }
      texture.needsUpdate = true;
    },
  };
}

export function createRoom3D(stage: Stage3D): Room3D {
  const { kit } = stage;
  const scene = new kit.Scene();
  const camera = new kit.PerspectiveCamera(50, 1, 0.03, 9000);

  // Two flat tones: a face is lit when it turns toward the light, and its shadow is the lit tone
  // times SHADE. With the toon ramp's dark step at 0, ambient light gives the shadow tone and the
  // sun adds the rest (three.js divides both by pi, so they are scaled up by it).
  const ramp = new kit.DataTexture(new Uint8Array([0, 255]), 2, 1, kit.RedFormat);
  ramp.minFilter = kit.NearestFilter;
  ramp.magFilter = kit.NearestFilter;
  ramp.generateMipmaps = false;
  ramp.needsUpdate = true;
  scene.add(new kit.AmbientLight(0xffffff, SHADE * Math.PI));
  const sun = new kit.DirectionalLight(0xffffff, (1 - SHADE) * Math.PI);
  sun.position.set(LIGHT[0], LIGHT[1], LIGHT[2]);
  scene.add(sun);

  const toon = new kit.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
  toon.toneMapped = false;

  // The edge: the solids again, from inside, pushed out on screen along their corner normals.
  const resolution = { value: new kit.Vector2(1, 1) };
  const ink = new kit.MeshBasicMaterial({ color: PALETTE.line, side: kit.BackSide });
  ink.toneMapped = false;
  ink.onBeforeCompile = (shader) => {
    shader.uniforms.uEdge = { value: EDGE };
    shader.uniforms.uResolution = resolution;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uEdge;\nuniform vec2 uResolution;',
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
  vec2 edgeOut = (projectionMatrix * vec4(normalize(normalMatrix * objectNormal), 0.0)).xy;
  edgeOut = length(edgeOut) > 0.0 ? normalize(edgeOut) : vec2(0.0);
  gl_Position.xy += edgeOut * gl_Position.w * uEdge * 2.0 / uResolution;`,
      );
  };

  // The static room and outside: one mesh, one edge mesh.
  const body = empty();
  const edges = empty();
  const curtainBody = empty();
  const curtainEdges = empty();
  for (const solid of SOLIDS) {
    if (solid.part === 'screen' || solid.part === 'patch') continue;
    const [b, e] = solid.part === 'curtain' ? [curtainBody, curtainEdges] : [body, edges];
    append(b, solid, false);
    if (solid.ink !== false) append(e, solid, true);
  }
  scene.add(new kit.Mesh(geometry(kit, body), toon));
  scene.add(new kit.Mesh(geometry(kit, edges), ink));

  // The curtain sways from its rod: one slow swing every 9 s.
  const rodY = 2.39;
  const rodZ = 0.12;
  const curtain = new kit.Group();
  curtain.position.set(0, rodY, rodZ);
  const hang = new kit.Group();
  hang.position.set(0, -rodY, -rodZ);
  hang.add(new kit.Mesh(geometry(kit, curtainBody), toon));
  hang.add(new kit.Mesh(geometry(kit, curtainEdges), ink));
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
  const screenMaterial = new kit.MeshBasicMaterial({ map: saver.texture, toneMapped: false });
  const screen = new kit.Mesh(new kit.PlaneGeometry(SCREEN.width, SCREEN.height), screenMaterial);
  screen.position.set(SCREEN.at[0], SCREEN.at[1], SCREEN.at[2]);
  scene.add(screen);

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
  const motes = new kit.Points(
    dustGeometry,
    new kit.PointsMaterial({
      color: PALETTE.sun,
      size: 0.0035,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      toneMapped: false,
    }),
  );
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
  const glare = new kit.CanvasTexture(glareSprite(256, '#fff2d2', 1.25, 0.13));
  glare.colorSpace = kit.SRGBColorSpace;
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
      saver.draw(seconds);
      screenMaterial.color.setScalar(brightness);
      stage.render(scene, camera);
    },
  };
}
