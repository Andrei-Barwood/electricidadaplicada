import base64, io, os, sys
from PIL import Image
f = sys.argv[1]
if os.path.exists(f):
    i = Image.open(f).convert("RGB"); i.thumbnail((400, 900))
    for q in (60, 45, 30, 20):
        b = io.BytesIO(); i.save(b, "WEBP", quality=q); t = base64.b64encode(b.getvalue()).decode()
        if len(t) < 34000: break
    for n in range(0, len(t), 3500): print(f"::notice title={f}#{n // 3500:02d}::{t[n:n + 3500]}")
