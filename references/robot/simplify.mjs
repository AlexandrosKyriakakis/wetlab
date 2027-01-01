// Derive a second, lightweight display mesh from the high-resolution FR3 GLB.
// This converter only supports the indexed GLB created by convert.py above.
import { readFile, writeFile } from 'node:fs/promises'
import { MeshoptSimplifier as simplify } from 'three/addons/libs/meshopt_simplifier.module.js'

await simplify.ready
const src = await readFile(new URL('fr3.glb', import.meta.url))
const jsonEnd = 20 + src.readUInt32LE(12)
const doc = JSON.parse(src.subarray(20, jsonEnd))
const input = src.subarray(jsonEnd + 8)
const buffers = []
let offset = 0

function extract(index) {
  const accessor = doc.accessors[index]
  const { byteLength, byteOffset } = doc.bufferViews[accessor.bufferView]
  const T = ({ 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array })[accessor.componentType]
  return new T(input.buffer, input.byteOffset + byteOffset, byteLength / T.BYTES_PER_ELEMENT)
}

function write(index, array) {
  const attr = doc.accessors[index]
  attr.count = array.length / (attr.type === 'VEC3' ? 3 : 1)
  if (attr.min) {
    attr.min = [Infinity, Infinity, Infinity]
    attr.max = [-Infinity, -Infinity, -Infinity]
    for (let i=0; i<array.length; i++) {
      const j = i % 3
      attr.min[j] = Math.min(attr.min[j], array[i])
      attr.max[j] = Math.max(attr.max[j], array[i])
    }
  }
  const view = doc.bufferViews[attr.bufferView]
  view.byteOffset = offset
  view.byteLength = array.byteLength
  const pad = (4-array.byteLength%4)%4
  buffers.push(Buffer.from(array.buffer, array.byteOffset, array.byteLength), Buffer.alloc(pad))
  offset += array.byteLength + pad
}

let total = 0
for (const mesh of doc.meshes) {
  for (const { attributes: { POSITION, NORMAL }, indices } of mesh.primitives) {
    let v = extract(POSITION), n = extract(NORMAL), tri = extract(indices)
    if (tri.length > 1500) {
      // Preserve higher density on the hand. Keep embossed lettering readable.
      const ratio = mesh.name === 'handSurface' ? .64 : mesh.name === 'link5Surface' ? .31 : .21
      const target = 3 * Math.max(300,Math.round(tri.length/3 * ratio))
      const [result] = simplify.simplifyWithAttributes(
        tri, v, 3, n, 3, [.004,.004,.004], null, target, .00032, ['ErrorAbsolute']
      )
      const [map, count] = simplify.compactMesh(result)
      const remap = (data) => {
        const kept = new Float32Array(count * 3)
        for(let i=0; i<map.length; i++)
          if(map[i] < count) kept.set(data.subarray(3*i,3*i+3), map[i]*3)
        return kept
      }
      v = remap(v)
      n = remap(n)
      tri = result
    }
    write(POSITION, v)
    write(NORMAL, n)
    write(indices, tri)
    total += tri.length/3
  }
}

doc.asset.extras.changeNotice += ' Triangle count reduced with meshoptimizer for realtime viewing.'
doc.buffers[0].byteLength = offset
const json = Buffer.from(JSON.stringify(doc))
const jsonLength = Math.ceil(json.length/4)*4
const length = 28 + jsonLength + offset
const header = (...nums) => Buffer.from(Uint32Array.from(nums).buffer)
const output = Buffer.concat([
  header(0x46546c67,2,length,jsonLength,0x4e4f534a),
  json, Buffer.alloc(jsonLength-json.length,32),
  header(offset,0x004e4942), ...buffers
])
await writeFile(new URL('fr3-lite.glb', import.meta.url), output)
console.log(total, 'visual triangles', length, 'bytes')
