"""Generate original Terruá reference GLB. No source mesh or texture from Sketchfab."""
import json
import math
import struct
from pathlib import Path

parts = [
    ('Vidrio', [(0, 0), (0.025, .46), (.045,.54), (.14,.57), (1.57,.57), (1.75,.53), (1.87,.42), (1.98,.31), (2.1,.23), (2.19,.205), (2.65,.205)], [.145,.035,.083,1], .18, .34),
    ('Cápsula', [(2.38,.213), (2.68,.213), (2.71,.23), (2.77,.23), (2.8,.216), (2.8,0)], [.42,.055,.105,1], .38,.42),
]
doc=dict(asset=dict(version='2.0',generator='Terruá original reference'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0,name='Botella Terruá original')],meshes=[dict(primitives=[])],materials=[],accessors=[],bufferViews=[],buffers=[])
buf=bytearray()
def add(data,target,kind,fmt,points,size):
    while len(buf)%4:buf.append(0)
    start=len(buf);buf.extend(data)
    i=len(doc['bufferViews'])
    doc['bufferViews'].append(dict(buffer=0,byteOffset=start,byteLength=len(data),target=target))
    j=len(doc['accessors'])
    a=dict(bufferView=i,componentType=fmt,count=len(points),type=kind)
    if size:
        a['min']=[min(p[k] for p in points) for k in range(size)]
        a['max']=[max(p[k] for p in points) for k in range(size)]
    doc['accessors'].append(a)
    return j
for name,profile,c,metal,rough in parts:
    p,n,ix=[],[],[]
    segments=64
    for j,(y,r) in enumerate(profile):
        y1,r1=profile[max(0,j-1)];y2,r2=profile[min(len(profile)-1,j+1)]
        length=math.hypot(y2-y1,r2-r1)
        for jx in range(segments):
            a=2*math.pi*jx/segments;s,t=math.sin(a),math.cos(a)
            p.append((r*s,y,r*t))
            n.append(((y2-y1)*s/length,-(r2-r1)/length,(y2-y1)*t/length))
    for j in range(len(profile)-1):
        for k in range(segments):
            a=j*segments+k;b=j*segments+(k+1)%segments;c1=a+segments;d=b+segments
            ix.extend((a,b,c1,b,d,c1))
    positions=add(b''.join(struct.pack('<fff',*x) for x in p),34962,'VEC3',5126,p,3)
    normals=add(b''.join(struct.pack('<fff',*x) for x in n),34962,'VEC3',5126,n,0)
    indices=add(struct.pack('<'+'H'*len(ix),*ix),34963,'SCALAR',5123,ix,0)
    doc['meshes'][0]['primitives'].append(dict(attributes=dict(POSITION=positions,NORMAL=normals),indices=indices,material=len(doc['materials'])))
    doc['materials'].append(dict(name=name,pbrMetallicRoughness=dict(baseColorFactor=c,metallicFactor=metal,roughnessFactor=rough)))
while len(buf)%4:buf.append(0)
doc['buffers']=[dict(byteLength=len(buf))]
raw=json.dumps(doc,separators=(',',':'),ensure_ascii=False).encode()
raw+=b' '*((-len(raw))%4)
out=struct.pack('<4sII', b'glTF',2,28+len(raw)+len(buf))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(buf),b'BIN\x00')+buf
target=Path(__file__).resolve().parent.parent/'public/models/terrua-reference-bottle.glb'
target.write_bytes(out)
print(len(out),target.name)
