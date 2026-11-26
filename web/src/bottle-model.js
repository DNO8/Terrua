/* Locally authored bottle mesh. Canvas 2D projects the mesh without requesting WebGL. */
export function mountBottle(canvas, left, right, qr) {
  const ctx=canvas.getContext('2d')
  if(!ctx) return false
  const rows=[
    [152,28,'foil'],[143,32,'foil'],[136,29,'foil'],[105,27,'foil'],
    [64,28,'glass'],[45,36,'glass'],[18,61,'glass'],[-8,68,'glass'],
    [-43,68,'glass'],[-115,68,'glass'],[-142,67,'glass'],[-152,59,'glass'],
  ]
  const n=36
  const cycle=2*Math.PI
  let angle=0, start=null
  function render(){
    const w=canvas.width,h=canvas.height
    const project=(x,y,z)=>{
      const scale=1+z/690
      return [w/2+x*scale*1.11,h/2-y*scale*1.11+z*.16]
    }
    const point=(a,y,r)=>[Math.sin(a)*r,y,Math.cos(a)*r]
    function poly(points,fill){
      ctx.beginPath()
      points.forEach(([x,y,z],i)=>{
        const [a,b]=project(x,y,z)
        if(i===0)ctx.moveTo(a,b);else ctx.lineTo(a,b)
      })
      ctx.closePath()
      ctx.fillStyle=fill
      ctx.strokeStyle=fill
      ctx.lineWidth=.8
      ctx.fill()
      ctx.stroke()
    }
    ctx.clearRect(0,0,w,h)
    ctx.beginPath();ctx.ellipse(w/2,h/2+174,71,12,0,0,cycle);ctx.fillStyle='#0b060b8f';ctx.fill()
    for(let i=0;i<n;i++){
      const a=-Math.PI/2+i*Math.PI/n, b=a+Math.PI/n, mid=(a+b)/2
      const t=Math.atan2(Math.sin(mid-angle),Math.cos(mid-angle))
      const light=.35+.65*Math.exp(-((mid+.45)**2)/.7)
      for(let j=0;j<rows.length-1;j++){
        const [y,r,mat]=rows[j], [yy,rr]=rows[j+1]
        let fill=mat==='foil'? `hsl(346 52% ${Math.round(13+light*27)}%)` : `hsl(329 32% ${Math.round(7+light*21)}%)`
        if(j===8&&Math.abs(t)<1.05)fill=`hsl(36 55% ${Math.round(52+light*26)}%)`
        poly([point(a,y,r),point(a,yy,rr),point(b,yy,rr),point(b,y,r)],fill)

      }
    }
    if(Math.abs(angle)<1.1){
      const [x,y]=project(...point(angle,-61,69))
      ctx.save()
      ctx.translate(x,y)
      ctx.scale(Math.max(.28,Math.cos(angle)),1)
      ctx.fillStyle='#34212c';ctx.textAlign='center';ctx.font='21px Georgia'
      ctx.fillText('Terruá',0,0)
      ctx.font='11px monospace';ctx.fillText('0401',0,17)
      ctx.restore()
    }
    const back=Math.atan2(Math.sin(angle+Math.PI),Math.cos(angle+Math.PI))
    if(Math.abs(back)<1.05 && qr?.complete && qr.naturalWidth){
      const [x,y]=project(...point(back,-75,69))
      const width=69*Math.max(.30,Math.cos(back))
      ctx.imageSmoothingEnabled=false
      ctx.drawImage(qr,x-width/2,y-27,width,68)
      ctx.imageSmoothingEnabled=true
    }
    if(Math.abs(angle)<.8){
      const [x,y]=project(...point(angle,123,30))
      ctx.save();ctx.translate(x,y);ctx.scale(Math.max(.3,Math.cos(angle)),1)
      ctx.fillStyle='#fff0df';ctx.font='bold 9px sans-serif';ctx.textAlign='center';ctx.fillText('SELLO',0,0)
      ctx.restore()
    }
  }
  function setAngle(to){angle=Math.atan2(Math.sin(to),Math.cos(to));render()}
  function rotate(amount){setAngle(angle+amount)}
  left.addEventListener('click',()=>rotate(-.28))
  right.addEventListener('click',()=>rotate(.28))
  canvas.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','Home'].includes(event.key))return
    event.preventDefault()
    if(event.key==='Home'){angle=0;render()}
    else rotate(event.key==='ArrowLeft'?-.22:.22)
  })
  canvas.addEventListener('pointerdown',event=>{start=event.clientX;canvas.setPointerCapture(event.pointerId)})
  canvas.addEventListener('pointermove',event=>{
    if(start===null)return
    rotate((event.clientX-start)*.012);start=event.clientX
  })
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>{start=null})
  qr?.addEventListener('load',render)
  render()
  return setAngle
}
