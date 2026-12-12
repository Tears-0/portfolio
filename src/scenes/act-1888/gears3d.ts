import { cameraDistance, type Stage3D } from '../../engine/stage3d';
import { gearGeometry, gearOutline } from './gear';
import type { PlacedGear } from './train';

/**
 * The hi-fi flywheel and pinion (the first piece of the art pass): the same involute outlines
 * as the lo-fi SVG, given depth and bevels and cast in brass, lit by a warm key light and a
 * gaslight that follows the cursor. They sit exactly where the SVG wheels sit and turn by the
 * same angles, so the lo-fi wheels can stand in whenever 3D cannot run.
 */
export interface Gears3D {
  /** Re-measures the SVG wheels and the canvas, and places the 3D wheels over them. */
  layout(): void;
  /** Each gear's rotation in degrees, as the SVG takes them (clockwise positive). */
  turn(rotations: ReadonlyMap<string, number>): void;
  /** 0–1: how far rust has taken the brass (the end of Act III). */
  rust(amount: number): void;
  /** 1 solid, 0 gone: the wheels fade as Transition C turns them into astrolabe rings. */
  fade(opacity: number): void;
  /** Moves the gaslight to the cursor (CSS px in the slot). */
  light(x: number, y: number): void;
  render(): void;
}

const FOV = 30;
const BRASS = 0xa87c34; // aged brass: the room is lit by gaslight, not a studio
const RUST = 0x8a3b12;
/** Lightening holes, as Gear.astro cuts them into the larger wheels. */
const holesFor = (teeth: number) => (teeth > 30 ? 6 : 0);

export function createGears3D(
  stage: Stage3D,
  slot: HTMLElement,
  svg: SVGSVGElement,
  train: readonly PlacedGear[],
  module: number,
): Gears3D {
  const { kit } = stage;
  const scene = new kit.Scene();
  scene.environment = stage.environment();
  scene.environmentIntensity = 0.28;
  const camera = new kit.PerspectiveCamera(FOV, 1, 10, 6000);

  const brass = new kit.MeshStandardMaterial({ color: BRASS, metalness: 1, roughness: 0.44 });
  const bronze = new kit.MeshStandardMaterial({ color: 0x8a6a3a, metalness: 1, roughness: 0.5 });
  const iron = new kit.MeshStandardMaterial({ color: 0x1a1310, metalness: 0.8, roughness: 0.6 });
  const brassColour = new kit.Color(BRASS);
  const rustColour = new kit.Color(RUST);

  scene.add(new kit.AmbientLight(0xffffff, 0.1));
  const key = new kit.DirectionalLight(0xffd9a0, 1.5);
  key.position.set(-0.6, 0.8, 1);
  scene.add(key);
  const gaslight = new kit.PointLight(0xf2c14e, 1.5, 0, 0);
  gaslight.position.set(0, 0, 320);
  scene.add(gaslight);

  // The rig turns a little away from the viewer about the first wheel's centre, so the
  // wheels' thickness shows; each wheel spins inside it.
  const rig = new kit.Group();
  rig.rotation.set(0.06, -0.22, 0);
  scene.add(rig);

  const first = train[0]!;
  const spins = new Map<string, InstanceType<typeof kit.Group>>();
  for (const gear of train) {
    const g = gearGeometry({ teeth: gear.teeth, module });
    const depth = gear === first ? 26 : 34;
    const shape = new kit.Shape();
    // The SVG's y runs down and three's runs up: flip it, and turn the other way (see turn()).
    gearOutline({ teeth: gear.teeth, module }).forEach(([x, y], i) =>
      i ? shape.lineTo(x, -y) : shape.moveTo(x, -y),
    );
    shape.closePath();
    const holes = holesFor(gear.teeth);
    for (let i = 0; i < holes; i++) {
      const a = (i / holes) * Math.PI * 2;
      const hole = new kit.Path();
      hole.absarc(
        g.root * 0.62 * Math.cos(a),
        g.root * 0.62 * Math.sin(a),
        g.root * 0.25,
        0,
        Math.PI * 2,
        true,
      );
      shape.holes.push(hole);
    }
    const body = new kit.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 3,
      bevelSize: 2,
      bevelSegments: 2,
      curveSegments: 20,
    });
    body.translate(0, 0, -depth / 2);
    const hub = new kit.CylinderGeometry(g.root * 0.22, g.root * 0.22, depth + 16, 40);
    hub.rotateX(Math.PI / 2);
    const axle = new kit.CylinderGeometry(g.root * 0.08, g.root * 0.08, depth + 30, 24);
    axle.rotateX(Math.PI / 2);

    const spin = new kit.Group();
    spin.add(new kit.Mesh(body, brass), new kit.Mesh(hub, bronze), new kit.Mesh(axle, iron));
    spin.position.set(gear.x - first.x, -(gear.y - first.y), 0);
    rig.add(spin);
    spins.set(gear.id, spin);
  }

  return {
    layout() {
      const { width, height } = stage.size();
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.position.set(0, 0, cameraDistance(height, FOV));
      camera.updateProjectionMatrix();
      // Where the SVG draws the first wheel, in the slot's own px.
      const box = svg.getBoundingClientRect();
      const frame = slot.getBoundingClientRect();
      const view = svg.viewBox.baseVal;
      const scale = box.width / view.width;
      const x = box.left - frame.left + (first.x - view.x) * scale;
      const y = box.top - frame.top + (first.y - view.y) * scale;
      rig.position.set(x - width / 2, height / 2 - y, 0);
      rig.scale.setScalar(scale);
    },
    turn(rotations) {
      for (const [id, degrees] of rotations) {
        const spin = spins.get(id);
        if (spin) spin.rotation.z = (-degrees * Math.PI) / 180;
      }
    },
    rust(amount) {
      const a = Math.min(1, Math.max(0, amount));
      brass.color.copy(brassColour).lerp(rustColour, a * 0.8);
      brass.roughness = 0.44 + 0.45 * a;
      brass.metalness = 1 - 0.5 * a;
    },
    fade(opacity) {
      const o = Math.min(1, Math.max(0, opacity));
      for (const material of [brass, bronze, iron]) {
        material.transparent = o < 1;
        material.opacity = o;
      }
      rig.visible = o > 0.01;
    },
    light(x, y) {
      const { width, height } = stage.size();
      gaslight.position.set(x - width / 2, height / 2 - y, 320);
    },
    render() {
      if (stage.holds(slot)) stage.render(scene, camera);
    },
  };
}
