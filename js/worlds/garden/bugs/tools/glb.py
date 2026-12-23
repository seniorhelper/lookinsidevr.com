import json,struct,io,numpy as np
from PIL import Image
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class G:
    def __init__(s,f):
        b=open(f,'rb').read(); L=struct.unpack('<I',b[12:16])[0]; s.j=json.loads(b[20:20+L]); s.b=b[28+L:]
    def acc(s,i,norm=True):
        a=s.j['accessors'][i]; v=s.j['bufferViews'][a['bufferView']]; t=CT[a['componentType']]; n=NC[a['type']]
        o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride') or n*t().itemsize
        r=np.lib.stride_tricks.as_strided(np.frombuffer(s.b,t,offset=o,count=((a['count']-1)*st)//t().itemsize+n),(a['count'],n),(st,t().itemsize)).copy()
        if norm and a.get('normalized'): r=r.astype(np.float32)/np.iinfo(t).max
        return r
    def img(s,ti):
        im=s.j['images'][s.j['textures'][ti['index']]['source']]; v=s.j['bufferViews'][im['bufferView']]
        return Image.open(io.BytesIO(s.b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]))
