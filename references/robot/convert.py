"""Reproduce the neutral display GLB from the ten Franka visual DAE files.

Run with Python 3 and NumPy. This uses the shapes, their source transforms
and a hand-matched, static display pose from the FR3 side elevation only.
It contains no mechanical model, control data or device interface.
"""
import json
from pathlib import Path
import struct
import xml.etree.ElementTree as ET
import numpy as np

HERE = Path(__file__).parent
ORIGIN = "https://github.com/frankarobotics/franka_description/tree/7aeeddc449edf8d62b594f9e36a81da53e7796f9/meshes"
ASSET = {
    "version":"2.0", "generator":"FR3 public visual mesh cataloguer",
    "copyright":"COLLADA meshes Copyright (C) 2024 Franka Robotics GmbH · Apache-2.0",
    "extras":{
        "source":ORIGIN,
        "changeNotice":"Converted visual geometry to indexed glTF, with transformed vertex frames, display pose, display material palette and normalized normals. No endorsement.",
        "sourceNotice":(HERE/"NOTICE").read_text(),
        "license":"Apache-2.0. See the accompanying LICENSE and NOTICE.",
    },
}

# Relative placements in the illustration. The 82.5 mm offsets are inferred
# from the CAD surface bounds, the drawing rounds these to 82 mm.
# Frames are baked into the shell surfaces so all parent rotations start at zero.
X,Y,Z = np.eye(3)
frame = lambda *axes: np.stack(axes, axis=1)
to_gltf = frame(X,-Z,Y)
a = 2 ** -.5
PARTS = [
    # name, parent, display offset in mm on right/up/depth axes, source visual orientation
    ("link0",None,(0,0,0), frame(X,Y,Z)),
    ("link1",0,(0,333,0), frame(X,Y,Z)),
    ("link2",1,(0,0,0), frame(X,-Z,Y)),
    ("link3",2,(0,316,0), frame(X,Y,Z)),
    ("link4",3,(82.5,0,0), frame(-Z,X,-Y)),
    ("link5",4,(384,82.5,0), frame(-Z,Y,X)),
    ("link6",5,(0,0,0), frame(X,Z,-Y)),
    ("link7",6,(88,0,0), frame(a*(X-Y),-a*(X+Y),-Z)),
    ("hand",7,(0,-107,0), frame(X,-Y,-Z)),
    ("fingerL",8,(0,-58.4,19), frame(X,-Y,-Z)),
    ("fingerR",8,(0,-58.4,-19), frame(-X,Y,-Z)),
]
PALETTE = {
    "Ceramic white": ("ecefed", .07,.35),
    "Trim white": ("e1e4e6", .12,.29),
    "Grip": ("383d41", .10,.52),
    "Graphite": ("292f34", .22,.39),
    "Inset": ("525c60", .34,.31),
    "Machined aluminium": ("bcc5cd", .79,.28),
    "Indigo glass": ("1ba2da", .11,.29),
    "Vermilion": ("e74517",.14,.33),
    "Emerald": ("21bd75",.12,.33)
}
SURFACE = {
    "link0": ["Inset","Vermilion","Trim white","Ceramic white","Machined aluminium","Indigo glass","Graphite"],
    "link1": ["Ceramic white"],
    "link2": ["Ceramic white"],
    "link3": ["Inset","Ceramic white"],
    "link4": ["Inset","Ceramic white"],
    "link5": ["Inset","Trim white","Ceramic white"],
    "link6": ["Indigo glass","Inset","Trim white","Vermilion","Trim white","Ceramic white","Machined aluminium","Emerald"],
    "link7": ["Inset","Trim white","Machined aluminium","Graphite"],
    "hand": ["Machined aluminium","Ceramic white","Grip","Grip","Machined aluminium"],
    "finger": ["Grip","Machined aluminium"],
}

def read_part(src, rot):
    root = ET.parse(HERE/(src+'.dae')).getroot()
    assert root.find('.//{*}up_axis').text == 'Z_UP'
    assert float(root.find('.//{*}unit').get('meter')) == 1
    nodes = root.findall('.//{*}node')
    assert len(nodes) == len(SURFACE[src])
    groups = {}
    for node,surface in zip(nodes,SURFACE[src]):
        tr = np.fromstring(node.find('{*}matrix').text, sep=' ').reshape(4,4)
        matrix = rot @ tr[:3,:3]
        offset = rot @ tr[:3,3]
        assert np.linalg.det(matrix)>0
        geo_id = node.find('{*}instance_geometry').get('url')[1:]
        geom = root.find(".//{*}geometry[@id='%s']"%geo_id)
        pos,norm = [np.fromstring(s.text, sep=' ').reshape(-1,3) for s in geom.findall('.//{*}float_array')]
        tri = geom.find('.//{*}triangles')
        assert [s.get("semantic") for s in tri.findall("{*}input")] == ["VERTEX","NORMAL"]
        idx = np.fromstring(tri.find('{*}p').text, dtype='int32', sep=' ').reshape(-1,2)
        assert len(idx)==3*int(tri.get("count"))
        v = (pos[idx[:,0]] @ matrix.T) + offset
        n = norm[idx[:,1]] @ np.linalg.inv(matrix)
        n /= np.maximum(1e-12,np.linalg.norm(n,axis=1,keepdims=True))
        # Two vertices have zero-length normals on nearly degenerate source faces.
        bad = np.linalg.norm(n,axis=1)<.99
        if bad.any():
            for i in np.flatnonzero(bad):
                n[i] = n[i-i%3+(i+1)%3]
        assert np.linalg.norm(n,axis=1).min()>.99
        groups.setdefault(surface,[]).append(np.hstack((v,n)))
    for surface,data in groups.items():
        raw = np.concatenate(data)
        # Match nearly coincident duplicates without welding sharp creases.
        keys = np.round(raw*np.array([1e7]*3+[1e3]*3)).astype(np.int32)
        _,kept,idx = np.unique(keys, axis=0, return_index=True, return_inverse=True)
        v = raw[kept,:3].astype('<f4')
        n = raw[kept,3:].astype('<f4')
        idx = idx.reshape(-1,3)
        idx = idx[(idx[:,0]!=idx[:,1]) & (idx[:,1]!=idx[:,2]) & (idx[:,2]!=idx[:,0])]
        keep,idx = np.unique(idx,return_inverse=True)
        v,n = v[keep],n[keep]
        yield surface,v,n,idx.flatten().astype('<u2' if len(v)<65535 else '<u4')

def material(label):
    rgb,metal,rough = PALETTE[label]
    linear = [(v/255.)**2.2 for v in bytes.fromhex(rgb)]
    out = {'name':label,'pbrMetallicRoughness':{'baseColorFactor':linear+[1.],'metallicFactor':metal,'roughnessFactor':rough}}
    if label in {'Indigo glass','Vermilion','Emerald'}:
        out['emissiveFactor'] = [v*.22 for v in linear]
    return out

def build():
    meta = {'asset':ASSET,'scene':0,'scenes':[{'nodes':[0],'name':'FR3'}],
            'nodes':[],'meshes':[],'materials':[material(l) for l in PALETTE],
            'accessors':[],'bufferViews':[]}
    body = bytearray()

    def add(arr, kind):
        attr = kind!='indices'
        view = {'buffer':0,'byteOffset':len(body),'byteLength':arr.nbytes,'target':34962 if attr else 34963}
        access = {'bufferView':len(meta['bufferViews']),'type':'VEC3' if attr else 'SCALAR',
                  'componentType':5126 if attr else (5123 if arr.itemsize==2 else 5125),'count':len(arr)}
        if kind=='POSITION':
            access.update(min=arr.min(0).tolist(),max=arr.max(0).tolist())
        meta['bufferViews'].append(view)
        meta['accessors'].append(access)
        body.extend(arr.tobytes())
        body.extend(b'\0'*(-len(body)%4))
        return len(meta['accessors'])-1

    total = 0
    for i,(name,parent,local,orient) in enumerate(PARTS):
        src = 'finger' if name.startswith('finger') else name
        node = {'name':name,'mesh':i,'translation':[v/1000 for v in local]}
        if parent is not None:
            meta['nodes'][parent].setdefault('children',[]).append(i)
        meta['nodes'].append(node)
        prims=[]
        for surface,v,n,idx in read_part(src,to_gltf@orient):
            prims.append({'material':list(PALETTE).index(surface),'attributes':{'POSITION':add(v,'POSITION'),'NORMAL':add(n,'NORMAL')},'indices':add(idx,'indices')})
            total += len(idx)//3
        meta['meshes'].append({'name':name+'Surface','primitives':prims})
    meta['buffers']=[{'byteLength':len(body)}]
    manifest=json.dumps(meta,separators=(',',':'),ensure_ascii=False).encode()
    manifest+=b' '*(-len(manifest)%4)
    content=struct.pack('<4sIIII',b'glTF',2,28+len(manifest)+len(body),len(manifest),0x4e4f534a)+manifest+struct.pack('<II',len(body),0x004e4942)+body
    (HERE/'fr3.glb').write_bytes(content)
    print(total,'visual triangles',len(content),'bytes')
if __name__=='__main__':
    build()
