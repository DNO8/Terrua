import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import QRCode from 'qrcode'

const nativeOriginalPath=__TERRUA_AUTHORIZED_ORIGINAL_GLB__ ? '/models/sketchfab-wine-bottle.glb' : null
const paint=(w,h,draw)=>{
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d')
  draw(ctx,w,h)
  const tex=new THREE.CanvasTexture(canvas)
  tex.colorSpace=THREE.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
function serialLabel(){
  return paint(512,256,(c,w,h)=>{
    c.fillStyle='#f9e9c9';c.fillRect(0,0,w,h)
    c.strokeStyle='#5c343b';c.lineWidth=5;c.strokeRect(16,16,w-32,h-32)
    c.fillStyle='#53283d';c.textAlign='center';c.font='700 57px Georgia';c.fillText('Terruá',w/2,88)
    c.font='700 67px monospace';c.fillText('0401',w/2,174)
    c.font='500 21px sans-serif';c.fillText('ORIGEN 1.200 · DEMO',w/2,218)
  })
}
function sealLabel(){
  return paint(256,128,(c,w,h)=>{
    c.fillStyle='#782a47';c.fillRect(0,0,w,h)
    c.fillStyle='#fff0d6';c.textAlign='center';c.font='bold 31px sans-serif';c.fillText('SELLO',w/2,55)
    c.font='bold 18px sans-serif';c.fillText('VER BAJO CÁPSULA',w/2,91)
  })
}
function curvedLabel(target,texture,{width,height,y,radius,angle}){
  const vertices=[],uvs=[],faces=[]
  const segments=28
  for(let i=0;i<=segments;i++){
    const u=i/segments,a=(u-.5)*width/radius+angle
    const x=Math.sin(a)*radius,z=Math.cos(a)*radius
    vertices.push(x,y-height/2,z,x,y+height/2,z)
    uvs.push(u,0,u,1)
    if(i<segments){const j=i*2;faces.push(j,j+2,j+1,j+2,j+3,j+1)}
  }
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2))
  geometry.setIndex(faces)
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}))
  target.add(mesh)
  return mesh
}
function normalize(root){
  const fit=new THREE.Group()
  const orient=new THREE.Group()
  orient.add(root)
  fit.add(orient)
  const bounds=new THREE.Box3().setFromObject(root),size=bounds.getSize(new THREE.Vector3())
  if(!(size.length()>0))throw new Error('Modelo vacío')
  if(size.x>size.y&&size.x>=size.z)orient.rotation.z=Math.PI/2
  else if(size.z>size.y&&size.z>size.x)orient.rotation.x=-Math.PI/2
  let box=new THREE.Box3().setFromObject(orient)
  let dims=box.getSize(new THREE.Vector3())
  if(!Number.isFinite(dims.y)||dims.y<1e-6)throw new Error('Modelo sin altura')
  fit.scale.setScalar(2.8/dims.y)
  box=new THREE.Box3().setFromObject(fit)
  const mid=box.getCenter(new THREE.Vector3())
  fit.position.set(-mid.x,-box.min.y,-mid.z)
  dims=box.getSize(new THREE.Vector3())
  return {fit,radius:Math.max(dims.x,dims.z)/2}
}

export async function mountNativeViewer(host, options) {
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'})
  // Limit fill-rate on mobile while keeping labels legible.
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65))
  renderer.outputColorSpace=THREE.SRGBColorSpace
  renderer.domElement.className='native-canvas'
  renderer.domElement.tabIndex=0
  renderer.domElement.setAttribute('role','img')
  renderer.domElement.setAttribute('aria-label','Botella 3D interactiva. Gira arrastrando o con las flechas.')
  host.prepend(renderer.domElement)
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(32,1,.05,60)
  const turntable=new THREE.Group();scene.add(turntable)
  const ambient=new THREE.HemisphereLight('#fbd4d7','#372344',2.15)
  const key=new THREE.DirectionalLight('#fff2cd',3.2);key.position.set(2,4,5)
  const rim=new THREE.DirectionalLight('#dc739f',1.65);rim.position.set(-4,3,-3)
  scene.add(ambient,key,rim)
  const observer=new ResizeObserver(draw)
  const controls=options.controls
  let angle=0, dragging=null
  function draw(){
    const w=host.clientWidth,h=host.clientHeight
    if(!w||!h)return
    const portrait=Math.min(1,w/h)
    camera.position.set(0,1.76,6.25+Math.max(0,.85-portrait)*3)
    camera.lookAt(0,1.4,0);camera.aspect=w/h;camera.updateProjectionMatrix()
    renderer.setSize(w,h,false);turntable.rotation.y=angle
    renderer.render(scene,camera)
  }
  function rotate(to){angle=to;draw()}
  const canvas=renderer.domElement
  const loader=new GLTFLoader()
  try{
    if(!nativeOriginalPath)throw new Error('Modelo original no disponible')
    const gltf=await loader.loadAsync(nativeOriginalPath)
    const {fit,radius}=normalize(gltf.scene)
    turntable.add(fit)
    const front=serialLabel(), qrCanvas=document.createElement('canvas')
    await QRCode.toCanvas(qrCanvas,options.verifyUrl,{width:384,margin:3,errorCorrectionLevel:'M',color:{dark:'#000000ff',light:'#ffffffff'}})
    const qr=new THREE.CanvasTexture(qrCanvas)
    qr.colorSpace=THREE.SRGBColorSpace
    curvedLabel(turntable,front,{width:radius*1.55,height:.56,y:.99,radius:radius+.018,angle:0})
    const qrLabel=curvedLabel(turntable,qr,{width:.54,height:.54,y:1.01,radius:radius+.018,angle:Math.PI})
    qrLabel.visible=false
    const seal=sealLabel()
    // A visible exterior marker, never a hidden code or verification secret.
    curvedLabel(turntable,seal,{width:.27,height:.16,y:2.635,radius:radius*.42+.018,angle:0})
    controls[0].addEventListener('click',()=>rotate(0))
    controls[1].addEventListener('click',()=>rotate(Math.PI))
    controls[2].addEventListener('click',()=>rotate(-.22))
    canvas.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','Home'].includes(e.key))return
      e.preventDefault()
      rotate(e.key==='Home'?0:angle+(e.key==='ArrowLeft'?-.28:.28))
    })
    canvas.addEventListener('pointerdown',e=>{dragging=e.clientX;canvas.setPointerCapture(e.pointerId)})
    canvas.addEventListener('pointermove',e=>{
      if(dragging===null)return
      rotate(angle+(e.clientX-dragging)*.012);dragging=e.clientX
    })
    for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,()=>{dragging=null})
    observer.observe(host)
    draw()
    function showStage(completed){
      qrLabel.visible=completed===4
      rotate([0,-.22,.48,-.58,Math.PI][completed]??0)
    }
    return {showStage}
  }catch(error){
    observer.disconnect()
    renderer.dispose()
    canvas.remove()
    throw error
  }
}