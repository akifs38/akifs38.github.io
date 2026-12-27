// Shrinks the raw model: welds, simplifies to two levels of detail, quantises and compresses with meshopt.
//   node tools/pack-athlete.mjs <raw dir> <out dir>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, prune, reorder, simplifyPrimitive, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { copyFileSync, readFileSync, statSync, writeFileSync } from 'node:fs';
const [raw, out] = process.argv.slice(2); await MeshoptEncoder.ready; await MeshoptSimplifier.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(`${raw}/athlete.raw.glb`), root = doc.getRoot(), scene = root.listScenes()[0], parent = scene.listChildren()[0], skin = root.listSkins()[0];
await doc.transform(weld());
const RATIO = { skin: [0.46, 0.16], kit: [0.52, 0.2] }, tri = p => p.getIndices().getCount() / 3;
for (const node of root.listNodes().filter(n => n.getMesh())) {
  const name = node.getName(), [a, b] = RATIO[name] ?? [0.62, 0.22], src = node.getMesh(), low = src.clone().setName(`${name}_low`); for (const p of src.listPrimitives()) { low.removePrimitive(p); const q = p.clone(); low.addPrimitive(q); const n0 = tri(p); simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: a, error: 0.0025, lockBorder: false }); simplifyPrimitive(q, { simplifier: MeshoptSimplifier, ratio: b, error: 0.02, lockBorder: false }); console.log(name.padEnd(14), n0, '→', tri(p), '/', tri(q)); }
  parent.addChild(doc.createNode(`${name}_low`).setMesh(low).setSkin(skin));
}
await doc.transform(prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeTexcoord: 14, quantizeNormal: 10 }));
await io.write(`${out}/athlete.glb`, doc); copyFileSync(`${raw}/moves.bin`, `${out}/moves.bin`); writeFileSync(`${out}/moves.json`, readFileSync(`${raw}/moves.json`)); console.log('glb', statSync(`${out}/athlete.glb`).size);
