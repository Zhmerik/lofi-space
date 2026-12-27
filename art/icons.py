# Кожен значок двічі: гладкою лінією й пікселями 20 на 20.
import json,sys,subprocess
from PIL import Image
SW=2.35 if len(sys.argv)<2 else 2.35
I=json.load(open('icons.json')); n=len(I); K=6; G=20
cells=''.join(f'<g transform="translate({i*G*K} 0) scale({G*K/24})"><path d="{d}" fill="none" stroke="#fff" stroke-width="{SW}" stroke-linecap="square" stroke-linejoin="miter"/></g>' for i,d in enumerate(I.values()))
open('icons.html','w').write(f'<body style="margin:0;background:#000"><svg width="{n*G*K}" height="{G*K}">{cells}</svg>')
open('icons.size','w').write(f'{n*G*K},{G*K}')
if len(sys.argv)>1:
    im=Image.open('icons.png').convert('L').crop((0,0,n*G*K,G*K)).resize((n*G,G),Image.BOX); px=im.load(); out={}
    pv=Image.new('L',(n*G,G))
    for i,k in enumerate(I):
        d='';cx=cy=0
        for y in range(G):
            x=0
            while x<G:
                if px[i*G+x,y]<100: x+=1; continue
                e=x
                while e<G and px[i*G+e,y]>=100: pv.putpixel((i*G+e,y),255); e+=1
                d+=f'M{x} {y}h{e-x}v1h-{e-x}z'; x=e
        out[k]=d
    pv.resize((n*G*4,G*4),Image.NEAREST).save('icons_px.png')
    open(sys.argv[1],'w',encoding='utf-8',newline='\n').write('// Створено art/icons.py. Гладкі значки в полі 24 на 24, піксельні в полі 20 на 20.\nexport const LINES = '+json.dumps(I,indent=2)+' as const\n\nexport type IconName = keyof typeof LINES\n\nexport const PIXELS: Record<IconName, string> = '+json.dumps(out,indent=2)+'\n')
