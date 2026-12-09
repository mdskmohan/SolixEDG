import re, sys, os, struct
from xml.etree import ElementTree as ET
W='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
R='{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
A='{http://schemas.openxmlformats.org/drawingml/2006/main}'
def size(p):
    b=open(p,'rb').read(32)
    if b[:8]==b'\x89PNG\r\n\x1a\n': return struct.unpack('>II',b[16:24])
    return None
for d in sys.argv[1:]:
    rels={}
    for m in re.finditer(r'Id="(rId\d+)"[^>]*Target="([^"]+)"', open(f'{d}/word/_rels/document.xml.rels',encoding='utf8').read()): rels[m.group(1)]=m.group(2)
    for m in re.finditer(r'Target="([^"]+)"[^>]*Id="(rId\d+)"', open(f'{d}/word/_rels/document.xml.rels',encoding='utf8').read()): rels[m.group(2)]=m.group(1)
    root=ET.parse(f'{d}/word/document.xml').getroot()
    print('=====',d)
    for p in root.iter(W+'p'):
        t=''.join(x.text or '' for x in p.iter(W+'t')).strip()
        imgs=[rels.get(b.get(R+'embed')) for b in p.iter(A+'blip')]
        if t: print('  T:',t[:160])
        for i in imgs: print('  IMG:',i, size(f'{d}/word/{i}'))
