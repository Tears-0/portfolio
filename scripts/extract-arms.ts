/**
 * Builds the prologue's arms model from VRoid's CC0 base model (Base_Female.vrm, from
 * https://opengameart.org/content/vroid-studio-cc0-models; licence "CC0" in the file's own
 * VRM metadata). The 16 MB source is not kept in the repository; run this to rebuild:
 *
 *   node scripts/extract-arms.ts <path to Base_Female.vrm>
 *
 * It keeps only the triangles weighted to the arm, hand and finger bones (the bare skin and
 * the sleeves), drops the face, hair, the other clothes and every texture (the site draws the
 * arms in flat toon colours), and stores the vertex data compactly. Output:
 * src/assets/models/arms/arms.glb.
 */
import { Document, NodeIO, type Primitive } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { compactPrimitive, prune, quantize } from '@gltf-transform/functions';
import { mkdirSync } from 'node:fs';

const source = process.argv[2];
const OUT_DIR = 'src/assets/models/arms';
const OUT = `${OUT_DIR}/arms.glb`;
if (!source) {
  console.error('Usage: node scripts/extract-arms.ts <path to Base_Female.vrm>');
  process.exit(1);
}

/** VRoid's arm, hand and finger bones on either side. */
const ARM = /^J_Bip_[LR]_(UpperArm|LowerArm|Hand|Thumb|Index|Middle|Ring|Little)/;
/** A triangle stays when each of its corners is at least this much moved by arm bones. */
const KEEP = 0.5;

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc: Document = await io.read(source);
const root = doc.getRoot();

const body = root.listMeshes().find((m) => m.getName().startsWith('Body'));
if (!body) throw new Error('No body mesh in the model');
const skin = root.listSkins()[0];
if (!skin) throw new Error('No skin in the model');
const armJoint = skin.listJoints().map((j) => ARM.test(j.getName()));

/** Keeps a primitive's triangles that belong to the arms; true when any are left. */
function keepArms(prim: Primitive): boolean {
  const joints = prim.getAttribute('JOINTS_0');
  const weights = prim.getAttribute('WEIGHTS_0');
  const indices = prim.getIndices();
  if (!joints || !weights || !indices) return false;
  const j = [0, 0, 0, 0];
  const w = [0, 0, 0, 0];
  const onArm = (v: number) => {
    joints.getElement(v, j);
    weights.getElement(v, w);
    return j.reduce((sum, joint, k) => sum + (armJoint[joint] ? w[k]! : 0), 0) >= KEEP;
  };
  const kept: number[] = [];
  const all = indices.getArray()!;
  for (let i = 0; i < all.length; i += 3) {
    const tri = [all[i]!, all[i + 1]!, all[i + 2]!];
    if (tri.every(onArm)) kept.push(...tri);
  }
  if (kept.length === 0) return false;
  indices.setArray(new Uint32Array(kept));
  return true;
}

for (const mesh of root.listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    const name = prim.getMaterial()?.getName() ?? '';
    const role = /Body_00_SKIN/.test(name) ? 'Skin' : /Tops/.test(name) ? 'Sleeve' : null;
    if (mesh !== body || !role || !keepArms(prim)) {
      prim.dispose();
      continue;
    }
    // The site supplies its own toon materials: keep only a name saying which part is which.
    const material = doc.createMaterial(role).setBaseColorFactor([1, 1, 1, 1]);
    prim.setMaterial(material);
    for (const semantic of prim.listSemantics()) {
      if (!['POSITION', 'NORMAL', 'JOINTS_0', 'WEIGHTS_0'].includes(semantic)) {
        prim.setAttribute(semantic, null);
      }
    }
    for (const target of prim.listTargets()) target.dispose();
    compactPrimitive(prim);
  }
  if (mesh.listPrimitives().length === 0) mesh.dispose();
}
// Nothing from the VRM's own extensions is needed (and three.js does not read them).
for (const ext of root.listExtensionsUsed()) ext.dispose();

await doc.transform(prune(), quantize({ quantizePosition: 14, quantizeNormal: 10 }));

mkdirSync(OUT_DIR, { recursive: true });
await io.write(OUT, doc);
const out = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const check = await out.read(OUT);
const tris = check
  .getRoot()
  .listMeshes()
  .flatMap((m) => m.listPrimitives())
  .map((p) => `${p.getMaterial()?.getName()}: ${(p.getIndices()?.getCount() ?? 0) / 3} triangles`);
console.log(`Wrote ${OUT}\n  ${tris.join('\n  ')}`);
