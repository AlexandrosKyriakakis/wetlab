import {outsideRoom} from './visibility.js'
import {Matrix4,Box3,Vector3,Group,InstancedMesh,Color,Mesh} from 'three'

// Snapshot the actual exterior triangles at the moment of entry. Names of
// repeated fittings come from the scene before instancing. This makes a
// drawer and its handle stay together even when their materials are batched.
const excluded=/^(Courtyard beyond the windows|Contact shadow|Display lead|Power lead|Signal lead|Cable (jacket|loom))/
const matrix=new Matrix4()
export function surfaces(root,batchInfo){
  root.updateWorldMatrix(true,true)
  const inv=new Matrix4().copy(root.matrixWorld).invert(),rows=[]
  root.traverseVisible(mesh=>{
    if(!mesh.isMesh||mesh.userData.shadowCard||excluded.test(mesh.name))return
    const mat=new Matrix4().multiplyMatrices(inv,mesh.matrixWorld)
    const source=batchInfo?.get(mesh)
    const count=mesh.isInstancedMesh?mesh.count:1
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
    for(let i=0;i<count;i++){
      const origin=source?.[i]||mesh
      if(excluded.test(origin.name))continue
      const names=[origin.name||'Mesh']
      let omit=false,station=mesh.userData.exhibitId,owner=station?mesh:null
      for(let node=origin.parent;node&&node!==root;node=node.parent){
        if(node.userData.shadowCard||excluded.test(node.name)){omit=true;break}
        if(!station&&node.userData.exhibitId){station=node.userData.exhibitId;owner=node}
        if(node.name)names.unshift(node.name)
      }
      if(omit)continue
      const transform=mat.clone()
      if(mesh.isInstancedMesh){
        mesh.getMatrixAt(i,matrix)
        transform.multiply(matrix)
      }
      const bounds=new Box3().copy(mesh.geometry.boundingBox).applyMatrix4(transform)
      if(bounds.isEmpty())continue
      const [x,y,z]=bounds.getCenter(new Vector3()).toArray()
      const meta={name:names.at(-1),path:names.join(' / '),x,y,z,index:i,station}
      rows.push({meta,mesh,transform,bounds,owner})
    }
  })
  return rows
}

// Freeze the visible shell without touching the parent, including moving
// pieces such as the two FR3 fingers. Split batched fittings only as needed.
export function makeAssembly(root,batchInfo,layout){
  const scene=new Group(),parts=layout.items.map(([key,title,note,offset,test,detail])=>({
    key,title,note,offset:new Vector3(...offset),test,detail,group:new Group(),box:new Box3(),batches:new Map(),count:0
  }))
  const disposables=[]
  for(const item of surfaces(root,batchInfo)){
    const {mesh,meta,bounds,transform}=item
    const part=parts.find(p=>!p.test||p.test(meta))
    part.count++
    part.box.union(bounds)
    if(mesh.isInstancedMesh){
      const batches=part.batches.get(mesh)||[]
      batches.push(item)
      part.batches.set(mesh,batches)
    }else{
      const copy=new Mesh(mesh.geometry,outsideRoom(mesh.material))
      copy.userData.owner=item.owner
      copy.matrixAutoUpdate=false
      copy.matrix.copy(transform)
      copy.renderOrder=mesh.renderOrder
      part.group.add(copy)
    }
  }
  for(const part of parts){
    for(const [mesh,items] of part.batches){
      const copy=new InstancedMesh(mesh.geometry,outsideRoom(mesh.material),items.length)
      copy.userData.owners=items.map(o=>o.owner)
      for(const [i,row] of items.entries()){
        copy.setMatrixAt(i,row.transform)
        if(mesh.instanceColor)copy.setColorAt(i,new Color().fromBufferAttribute(mesh.instanceColor,row.meta.index))
      }
      copy.renderOrder=mesh.renderOrder
      part.group.add(copy)
      disposables.push(copy)
    }
    delete part.batches
    part.group.name=part.title
    part.group.userData.piece=part.key
    part.center=part.box.getCenter(new Vector3())
    if(part.count)scene.add(part.group)
  }
  const visible=parts.filter(p=>p.count)
  function separate(amount){
    for(const part of visible)part.group.position.copy(part.offset).multiplyScalar(amount)
    scene.updateMatrixWorld(true)
  }
  function dispose(){
    for(const mesh of disposables)mesh.dispose()
    scene.clear()
  }
  return {parts:visible,group:scene,separate,dispose,view:new Vector3(...layout.view).normalize()}
}
