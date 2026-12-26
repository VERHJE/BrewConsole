# renders -> webp in glas.js. python lagen.py <map> [kwaliteit]
import json,base64,subprocess,sys,os
bron=sys.argv[1]; kw=sys.argv[2] if len(sys.argv)>2 else '80'; uit={}; som=0; os.makedirs('webp',exist_ok=True)
def web(naam):
    global som; p=f'{bron}/{naam}.png'
    if not os.path.exists(p): return None
    subprocess.run(['convert',p,'-define','webp:alpha-quality=85','-define','webp:method=6','-quality',kw,f'webp/{naam}.webp'],check=True); d=open(f'webp/{naam}.webp','rb').read(); som+=len(d); return 'data:image/webp;base64,'+base64.b64encode(d).decode()
for beeld in ('set','dicht'):
    for s in ('helder','wit','chemex','kan'):
        k=f'{beeld}-{s}'; j=f'{bron}/{k}.json'
        if not os.path.exists(j) or not os.path.exists(f'{bron}/{k}-e.png') or not os.path.exists(f'{bron}/{k}-f.png'): continue
        g=json.load(open(j)); g['naam']=k
        for l in 'efmd':
            w=web(f'{k}-{l}')
            if w: g[l]=w
        if s=='helder' and (w:=web(f'{k}-k')):
            q=json.load(open(f'{bron}/{k}-k.json')); y0,y1={'set':(.5,.9),'dicht':(.42,.96)}[beeld]; b,h=map(int,subprocess.check_output(['identify','-format','%w %h',f'{bron}/{k}-k.png']).split()); g['k']=w; g['kg']={'br':1.5*{'set':18.5,'dicht':17}[beeld],'hw':h/b,'tx':(q['tuit'][0]-.5)/.5,'ty':(q['tuit'][1]-(1-y1))/(y1-y0)}
        uit[k]=g
js='const GLAS='+json.dumps(uit)+';\n'+"".join(f"if(GLAS['{b}-wit']){{const w=GLAS['{b}-wit'],h=GLAS['{b}-helder'];if(h.m)w.m=h.m;if(h.d){{w.d=h.d;w.dk=1}}}}\n" for b in ('set','dicht'))
open('glas.js','w').write(js); print(list(uit),round(som/1e6,2),'MB')
