import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {test} from 'node:test'
import {Box3,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

test('original mobile-sized GLB really loads in Three.js, with an upright bottle', async()=>{
  const raw=await readFile(new URL('../public/models/terrua-reference-bottle.glb',import.meta.url))
  assert(raw.byteLength<50000)
  assert.equal(raw.subarray(0,4).toString(),'glTF')
  const data=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)
  const {scene}=await new GLTFLoader().parseAsync(data,'')
  const dimensions=new Box3().setFromObject(scene).getSize(new Vector3())
  assert(dimensions.y>2.79&&dimensions.y<2.81)
  assert(dimensions.x>1.13&&dimensions.x<1.15)
  let meshes=0
  scene.traverse(object=>{if(object.isMesh){meshes++;assert(object.geometry.attributes.normal)}})
  assert.equal(meshes,2)
})
