import {Quaternion,Box3,Vector3,Matrix4,Scene,Mesh,InstancedMesh,OrthographicCamera} from 'three'

const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const skip=/^(Contact shadow|Display lead|Power lead|Signal lead|Cable (jacket|loom))/
export const drawingViews={
 front:{line:'Front',u:'W',v:'H',look:[0,0,1],up:[0,1,0]},
 right:{line:'Right',u:'D',v:'H',look:[1,0,0],up:[0,1,0]},
 top:{line:'Top',u:'W',v:'D',look:[0,1,0],up:[0,0,-1]},
 rear:{line:'Back',u:'W',v:'H',look:[0,0,-1],up:[0,1,0]},
 left:{line:'Left',u:'D',v:'H',look:[-1,0,0],up:[0,1,0]},
 bottom:{line:'Below',u:'W',v:'D',look:[0,-1,0],up:[0,0,1]},
 iso:{line:'Isometric',u:'',v:'',look:[1,1,1],up:[0,1,0]}
}

export function subject(w,id,which=0,key=''){
  const part=key?w.details.find(row=>row.id===id&&row.which===which&&row.key===key):null
  const root=key?part?.node:w.exhibits.get(id)?.[which]
  if(!root)return
  return {id,which,key,root,part}
}

// A rotation followed by a non-uniform parent scale can introduce shear.
// Never cancel the stretch by treating a sheared basis as an orientation.
export function studyFrame(root,matrix=new Matrix4()){
  matrix.extractRotation(root.matrixWorld)
  if(Math.abs(matrix.determinant()-1)>1e-12){
    const q=new Quaternion(),own=new Quaternion()
    for(let n=root;n;n=n.parent){
      if(n.matrixAutoUpdate)q.premultiply(n.quaternion)
      else{
        matrix.extractRotation(n.matrix)
        q.premultiply(own.setFromRotationMatrix(matrix).normalize())
      }
    }
    matrix.makeRotationFromQuaternion(q.normalize())
  }
  return matrix.copyPosition(root.matrixWorld).invert()
}

// Draw in the local axes of the chosen part, preserving any scale that
// the parent applies. Freeze transforms without reparenting live objects.
export function snapshot({id,root,part}){
  const scene=new Scene()
  root.updateWorldMatrix(true,true)
  const inverse=studyFrame(root)
  const entries=[],box=new Box3()
  const matrix=new Matrix4(),p=vec()
  let vertices=0
  function visit(o){
    if(o!==root&&!o.visible||o.userData.shadowCard||skip.test(o.name))return
    if(!part&&id==='room'&&o.name==='Suspended ceiling')return
    if(o.isMesh&&o.material.visible!==false){
      const clone=o.isInstancedMesh?new InstancedMesh(o.geometry,o.material,o.count):new Mesh(o.geometry,o.material)
      clone.name=o.name
      clone.matrixAutoUpdate=false
      clone.matrix.multiplyMatrices(inverse,o.matrixWorld)
      clone.renderOrder=o.renderOrder
      clone.frustumCulled=false
      const geometry=o.geometry
      const points=geometry.attributes.position
      for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
        if(o.isInstancedMesh){
          o.getMatrixAt(j,matrix)
          clone.setMatrixAt(j,matrix)
          matrix.premultiply(clone.matrix)
        }else matrix.copy(clone.matrix)
        for(let i=0;i<points.count;i++)box.expandByPoint(p.fromBufferAttribute(points,i).applyMatrix4(matrix))
        vertices+=points.count
      }
      entries.push({object:clone,material:o.material})
      scene.add(clone)
    }
    for(const child of o.children)visit(child)
  }
  visit(root)
  if(box.isEmpty())return
  const center=box.getCenter(vec()),extent=box.getSize(vec())
  scene.updateMatrixWorld(true)
  return {
    entries,scene,box,vertices,center,extent,
    mm:{W:extent.x*1000,H:extent.y*1000,D:extent.z*1000},
    dispose(){
      for(const row of entries)if(row.object.isInstancedMesh)row.object.dispose()
      scene.clear()
    }
  }
}

export function projection(model,view,longEdge=1440,orientation){
  const {center,box,extent}=model
  const {look,up,u,v,line}=drawingViews[view]
  const front=orientation?.clone().normalize()||vec(...look).normalize()
  const across=vec().crossVectors(vec(...up),front)
  if(across.lengthSq()<1e-10)across.set(1,0,0)
  across.normalize()
  const vertical=vec().crossVectors(front,across).normalize()
  const size=extent.length()
  const magnitude=d=>Math.abs(d.x)*extent.x+Math.abs(d.y)*extent.y+Math.abs(d.z)*extent.z
  const spanU=magnitude(across),spanV=magnitude(vertical)
  const pitch=Math.max(spanU,spanV,.000001)/(longEdge-12)
  const w=Math.max(16,Math.round(spanU/pitch)+12),h=Math.max(16,Math.round(spanV/pitch)+12)
  const near=.1*size,far=3*size
  const camera=new OrthographicCamera(-w*pitch*.5,w*pitch*.5,h*pitch*.5,-h*pitch*.5,near,far)
  camera.up.copy(vertical)
  camera.position.copy(center).addScaledVector(front,1.55*size)
  camera.lookAt(center)
  camera.updateMatrixWorld(true)
  return {view,camera,w,h,u,v,line,spanU,spanV,pitch,depthPixels:(far-near)/pitch,
    // These are projected lengths in the drawing plane. A screen ruler
    // measures between projected points, regardless of hidden depth.
    vector:(x,y)=>center.clone().addScaledVector(across,(x-w*.5)*pitch).addScaledVector(vertical,(h*.5-y)*pitch)}
}
