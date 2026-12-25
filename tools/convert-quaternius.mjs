// Usage: npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions
//        node tools/convert-quaternius.mjs <folder with .gltf files> public/assets/roster/q M_
// Quaternius modular characters -> small .glb files with Mixamo-style main bone names (no prefix),
// keeping only the Idle and Wave animations.
import { NodeIO } from '@gltf-transform/core';
import { dedup, prune, quantize, weld } from '@gltf-transform/functions';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import fs from 'fs'; import path from 'path';
const MAP = { Hips: 'Hips', Abdomen: 'Spine', Torso: 'Spine1', Chest: 'Spine2', Neck: 'Neck', Head: 'Head' };
for (const s of ['L', 'R']) { const S = s === 'L' ? 'Left' : 'Right';
  Object.assign(MAP, { [`Shoulder.${s}`]: `${S}Shoulder`, [`UpperArm.${s}`]: `${S}Arm`, [`LowerArm.${s}`]: `${S}ForeArm`, [`Wrist.${s}`]: `${S}Hand`,
    [`UpperLeg.${s}`]: `${S}UpLeg`, [`LowerLeg.${s}`]: `${S}Leg`, [`Foot.${s}`]: `${S}Foot` }); }
const KEEP = new Set(['Idle', 'Wave']);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [src, out, prefix] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(src).filter((f) => f.endsWith('.gltf'))) {
  const doc = await io.read(path.join(src, f));
  const root = doc.getRoot();
  for (const n of root.listNodes()) if (MAP[n.getName()]) n.setName(MAP[n.getName()]);
  for (const a of root.listAnimations()) if (!KEEP.has(a.getName())) a.dispose();
  await doc.transform(prune(), dedup(), quantize({ quantizeNormal: 10 }));
  const name = prefix + f.replace('.gltf', '').replace(/_/g, '') + '.glb';
  await io.write(path.join(out, name), doc);
  console.log(name, (fs.statSync(path.join(out, name)).size / 1024).toFixed(0) + ' KB');
}
