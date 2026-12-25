"""plate_in.py <page> <A|B|C> <picture>: brings a plate into a page: twice its size (Lanczos), a little sharper, no hidden data. Writes <page>/plate/<A|B|C>.png."""
import os, sys
from PIL import Image, ImageFilter
S = '/Users/valmirjunior/dev/vision/scratch/lino-r12/S/'; pg, k, src = sys.argv[1:4]; O = f'{S}{pg}/plate/'; os.makedirs(O, exist_ok=True)
if os.path.exists(O + k + '.png'): sys.exit('exists: ' + O + k + '.png')
im = Image.open(src).convert('RGB'); n = 2 if im.width < 1000 else 1; im = im.resize((im.width * n, im.height * n), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2.2, 70, 2)); Image.frombytes('RGB', im.size, im.tobytes()).save(O + k + '.png'); print(k, Image.open(src).size, '->', im.size)
