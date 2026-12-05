# Erzeugt build/icon.ico aus PNG-Vorlagen MorphSmith-<größe>.png: bis 64 px als klassische BMP-Einträge (NSIS/alte Tools), darüber PNG.
# Aufruf: python3 scripts/make-ico.py <ordner-mit-pngs> build/icon.ico
import struct, sys, io
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
sizes = [16,20,24,32,40,48,64,96,128,256]
entries = []
for s in sizes:
    path = f"{src}/MorphSmith-{s}.png"
    raw = open(path,'rb').read()
    im = Image.open(path).convert('RGBA'); assert im.size == (s,s)
    if s <= 64:
        # klassischer 32-bit-DIB (BGRA, unten nach oben) + AND-Maske, für maximale Kompatibilität (NSIS, alte Tools)
        px = im.load()
        xor = bytearray()
        for y in range(s-1, -1, -1):
            for x in range(s):
                r,g,b,a = px[x,y]; xor += bytes((b,g,r,a))
        rowbytes = ((s + 31)//32)*4
        andm = bytearray()
        for y in range(s-1, -1, -1):
            row = bytearray(rowbytes)
            for x in range(s):
                if px[x,y][3] == 0: row[x//8] |= 0x80 >> (x%8)
            andm += row
        hdr = struct.pack('<IiiHHIIiiII', 40, s, s*2, 1, 32, 0, len(xor)+len(andm), 0, 0, 0, 0)
        data = hdr + bytes(xor) + bytes(andm)
    else:
        data = raw
    entries.append((s, data))
off = 6 + 16*len(entries)
buf = io.BytesIO(); buf.write(struct.pack('<HHH',0,1,len(entries)))
for s,d in entries:
    buf.write(struct.pack('<BBBBHHII', s%256, s%256, 0, 0, 1, 32, len(d), off)); off += len(d)
for s,d in entries: buf.write(d)
open(out,'wb').write(buf.getvalue())
# Gegenprobe: Pillow muss jede Größe lesen können
ic = Image.open(out); print(sorted(ic.info['sizes']))
for s in (16,32,48,256):
    ic.size=(s,s); ic.load()
    ref = Image.open(f"{src}/MorphSmith-{s}.png").convert('RGBA')
    print(s, list(ic.convert('RGBA').get_flattened_data()) == list(ref.get_flattened_data()))
