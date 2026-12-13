import armsUrl from '../../assets/models/arms/arms.glb?url';
import { MAX_DPR, cameraDistance, type Stage3D } from '../../engine/stage3d';
import type { Mesh, Object3D } from '../../engine/three-kit';
import { createToonSet } from './anime-skin';
import { armPose, bone, type Vec3 } from './arm-pose';
import { createSpark } from './spark3d';

/**
 * The prologue's hi-fi hands (storyboard P1–P2): two arms held out toward the viewer, palms up
 * and cupped together round a star-like light, drawn in a flat toon style after MMD
 * (anime-skin.ts): two hard tones, a dark edge line, and a fade into the page's darkness with
 * distance from the light, so the arms run back into the dark and no end of the model is ever
 * seen. The light (spark3d.ts) has its own shader, a realistic glare rather than toon; it is the
 * only lamp, in the colour the time machine is charging toward, it twinkles, and it is the only
 * feedback for the hold. The model is VRoid's CC0 base figure, cut down to its arms
 * (scripts/extract-arms.ts) and posed in code (arm-pose.ts).
 */
export interface Hands3D {
  /** Re-measures the light on the page and places the spark on it. */
  layout(): void;
  /** The light's colour (#rrggbb) and how many eras back it has charged (0–3). */
  charge(colour: string, level: number): void;
  /**
   * Advances the spark and the colour change. `seconds` is a running clock; `progress` is the
   * hold so far in eras (0–3, so 1.5 is halfway from 2099 to Now).
   */
  tick(seconds: number, progress: number): void;
  render(): void;
}

const FOV = 30;
/** How far the pair is tipped toward the viewer: we look down into the palms. */
const TILT = 0.95;
/** Screen px per metre of arm, as a share of the art box's width. */
const SCALE = 2.6;
/** How high the spark floats above the middle of the cupped palms, in metres. */
const LIFT = 0.025;
/**
 * The spark's lamp. It does not weaken with distance (decay 0), so each toon tone is one flat
 * colour; the fade into the dark does the falling off instead.
 */
const GLOW = 0.8;
const SKIN = 0xe7bca6;
const SLEEVE = 0x2a2d35;
const INK = 0x040507;
/** Visible within this distance of the spark (metres), gone into the dark beyond the second. */
const FADE_NEAR = 0.04;
const FADE_FAR = 0.15;
/** How far the view reaches past the art box, as shares of its width and height. */
const REACH = { side: 0.4, above: 0.45, below: 0.25 };

export async function createHands3D(
  stage: Stage3D,
  slot: HTMLElement,
  art: HTMLElement,
  light: HTMLElement,
): Promise<Hands3D> {
  const { kit } = stage;
  const { scene: model } = await new kit.GLTFLoader().loadAsync(armsUrl);

  const scene = new kit.Scene();
  const camera = new kit.PerspectiveCamera(FOV, 1, 10, 8000);
  // The rig's origin is the spark: it sits on the light on the page, and everything turns about it.
  const rig = new kit.Group();
  rig.rotation.x = TILT;
  scene.add(rig);
  scene.add(new kit.AmbientLight(0xffffff, 0.015));

  // The flat toon look: skin and sleeve tones, and an edge line round every mesh. The edge is
  // the same skinned mesh drawn again, sharing its skeleton, so it follows the pose.
  const toons = createToonSet(kit, INK);
  const skin = toons.toon(SKIN);
  const sleeve = toons.toon(SLEEVE);
  const meshes: Mesh[] = [];
  const bones = new Map<string, Object3D>();
  model.traverse((node) => {
    if ((node as Mesh).isMesh) meshes.push(node as Mesh);
    if (node.name.startsWith('J_Bip_')) bones.set(node.name, node);
  });
  for (const mesh of meshes) {
    const was = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    mesh.material = was?.name === 'Sleeve' ? sleeve : skin;
    mesh.frustumCulled = false; // a skinned mesh's bounds do not follow its pose
    const edge = mesh.clone();
    edge.material = toons.ink;
    mesh.parent?.add(edge);
  }

  // Every bone's rest position, then the pose. The bones have no rotation at rest, so the rest
  // positions in the file are all the pose needs (arm-pose.ts).
  model.updateMatrixWorld(true);
  const at = new kit.Vector3();
  const rest: Record<string, Vec3> = {};
  for (const [name, node] of bones) rest[name] = node.getWorldPosition(at).toArray();
  const pose = (closing: number) => {
    for (const side of ['L', 'R'] as const) {
      for (const [name, q] of Object.entries(armPose(rest, side, closing))) {
        bones.get(name)?.quaternion.set(...q);
      }
    }
  };
  pose(1);

  // The spark floats over the middle of the bowl the two palms make: between the hands, a little
  // nearer the knuckles than the wrists, as seen from above. The model faces -z, so it turns round
  // to face the viewer, about that point.
  model.updateMatrixWorld(true);
  const centre = new kit.Vector3();
  const part = (side: 'L' | 'R', name: string, weight: number) =>
    centre.addScaledVector(bones.get(bone(side, name))?.getWorldPosition(at) ?? at, weight);
  for (const side of ['L', 'R'] as const) {
    part(side, 'Hand', 0.15);
    part(side, 'Middle1', 0.35);
  }
  centre.y += LIFT;
  model.position.copy(centre).negate();
  const body = new kit.Group();
  body.rotation.y = Math.PI;
  body.add(model);
  rig.add(body);

  const spark = createSpark(kit, GLOW);
  spark.group.rotation.x = -TILT; // facing the viewer, so its embers rise up the screen like heat
  rig.add(spark.group);

  // Hover or focus on the light: the star brightens, inviting the press.
  let inviting = false;
  const invite = (on: boolean) => () => (inviting = on || light.matches(':focus-visible'));
  light.addEventListener('pointerenter', invite(true));
  light.addEventListener('pointerleave', invite(false));
  light.addEventListener('focus', invite(true));
  light.addEventListener('blur', invite(false));

  const colour = new kit.Color(0x9fe7f5);
  const target = new kit.Color(0x9fe7f5);
  let level = 0;
  let shown = 0; // the progress drawn: it rises with the hold, and sinks back gently on release
  let lean = 0; // how far the invite has come in
  let last = 0;

  return {
    layout() {
      const { width, height } = stage.size();
      if (!width || !height) return;
      const stageBox = slot.getBoundingClientRect();
      const box = art.getBoundingClientRect();
      const spot = light.getBoundingClientRect();
      const scale = box.width * SCALE;
      // The view is framed round the art box, reaching past it so the arms can run back into the
      // dark; the canvas is the whole stage, a wider window onto that same view.
      const frame = {
        left: box.left - box.width * REACH.side,
        top: box.top - box.height * REACH.above,
        width: box.width * (1 + 2 * REACH.side),
        height: box.height * (1 + REACH.above + REACH.below),
      };
      camera.aspect = frame.width / frame.height;
      camera.position.set(0, 0, cameraDistance(frame.height, FOV));
      camera.setViewOffset(
        frame.width,
        frame.height,
        stageBox.left - frame.left,
        stageBox.top - frame.top,
        width,
        height,
      );
      rig.position.set(
        spot.left + spot.width / 2 - frame.left - frame.width / 2,
        frame.height / 2 - (spot.top + spot.height / 2 - frame.top),
        0,
      );
      rig.scale.setScalar(scale);
      toons.uniforms.light.value.copy(rig.position);
      toons.uniforms.near.value = FADE_NEAR * scale;
      toons.uniforms.far.value = FADE_FAR * scale;
      toons.uniforms.resolution.value.set(width, height);
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      spark.fit(width * dpr, height * dpr);
    },
    charge(next, nextLevel) {
      target.set(next);
      level = nextLevel;
    },
    tick(seconds, progress) {
      const dt = Math.min(0.1, Math.max(0, seconds - last));
      last = seconds;
      colour.lerp(target, Math.min(1, dt / 0.3)); // a 300 ms crossfade, like the rest
      shown = Math.max(progress, shown - dt * 2.5, level);
      lean += ((inviting ? 1 : 0) - lean) * Math.min(1, dt / 0.25);
      spark.update(seconds, shown, colour, lean);
      // The hands close a little round a charging spark.
      pose(1 + 0.12 * Math.min(3, shown));
    },
    render() {
      if (stage.holds(slot)) stage.render(scene, camera);
    },
  };
}
