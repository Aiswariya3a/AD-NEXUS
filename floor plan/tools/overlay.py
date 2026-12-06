import json, sys
from PIL import Image, ImageDraw, ImageFont, ImageEnhance
plan=Image.open(sys.argv[1]).convert('RGB'); g=json.load(open(sys.argv[2],encoding='utf-8'))
plan=Image.blend(Image.new('RGB',plan.size,'white'),plan,0.28)
base=plan.convert('RGBA'); ov=Image.new('RGBA',base.size,(0,0,0,0)); d=ImageDraw.Draw(ov)
FS=ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf',16); FL=ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf',20)
SPC={'room':(60,140,255,40),'circulation':(150,150,150,30)}
for s in g['spaces']: d.polygon([tuple(p) for p in s['polygon']],fill=SPC[s['kind']])
COL={'solidExterior':((40,40,40),9),'solid':((110,60,20),7),'glazedClear':((0,170,230),6),'glazedFull':((0,90,255),8),
     'glazedTranslucent':((150,60,220),7),'glazedStriped':((240,120,0),7),'hubPanel':((20,150,60),4),'deskScreen':((200,0,120),3),'tableBackMarker':((200,0,120),3)}
for f in g['fixtures']:
    if f['kind']=='dais': d.polygon([tuple(p) for p in f['polygon']],fill=(255,190,0,150),outline=(200,120,0,255))
    elif f['kind']=='networkRack': d.polygon([tuple(p) for p in f['polygon']],fill=(70,70,70,220))
    else:
        for a,b in f.get('outlineSegments',f['outlineSegmentsAsDrawn']): d.line([tuple(a),tuple(b)],fill=(60,60,200,255),width=3)
for w in g['walls']:
    c,wd=COL[w['construction']]; d.line([tuple(w['a']),tuple(w['b'])],fill=c+(255,),width=wd)
for p in g['pillars']: d.polygon([tuple(q) for q in p['polygon']],fill=(0,0,0,255))
for o in g['openings']:
    c=(255,255,255) if o['kind']!='window' else (150,150,150)
    d.line([tuple(o['a']),tuple(o['b'])],fill=c+(255,),width=11)
    d.line([tuple(o['a']),tuple(o['b'])],fill=((0,200,200) if o['kind']!='window' else (120,120,120))+(255,),width=5)
    mx=(o['a'][0]+o['b'][0])/2; my=(o['a'][1]+o['b'][1])/2; d.text((mx+6,my+4),o['id'],fill=(0,0,0,255),font=FS)
for v in g['devices']:
    if v['kind']=='wallDisplay':
        d.line([tuple(v['a']),tuple(v['b'])],fill=(230,0,0,255),width=8); d.text((v['a'][0],v['a'][1]+10),v['id'],fill=(200,0,0,255),font=FL)
for s in g['spaces']:
    xs=[p[0] for p in s['polygon']]; ys=[p[1] for p in s['polygon']]
    cx=sum(xs)/len(xs); cy=sum(ys)/len(ys)
    pos={'common-area':(1300,790),'annex-passage':(512,1150),'network-ahc-passage':(1530,1010),'conference-room':(400,1080),'network-room':(1300,1030),'sindhanai-studio':(1770,880),'ahc-room':(1400,1150)}
    if s['id'] in pos: cx,cy=pos[s['id']]
    short={'common-area':'Common area','network-ahc-passage':'Passage','annex-passage':'Passage','conference-room':'Conference'}
    t=short.get(s['id'],s['label'])
    w=d.textlength(t,font=FL); d.rectangle((cx-w/2-3,cy-12,cx+w/2+3,cy+12),fill=(255,255,255,220)); d.text((cx-w/2,cy-11),t,fill=(0,0,90,255),font=FL)
img=Image.alpha_composite(base,ov).convert('RGB').crop((280,90,2110,1270))
# legend
L=Image.new('RGB',(img.width,190),'white'); ld=ImageDraw.Draw(L); x,y=15,10
ld.text((15,8),"Draft trace over your plan (faded). Check: anything missing, extra, or in the wrong place?",fill='black',font=FL)
items=[('Outer wall (solid)',(40,40,40)),('Inner solid wall',(110,60,20)),('Glass over hip-height base',(0,170,230)),('Full-height clear glass',(0,90,255)),
('Translucent glass',(150,60,220)),('Striped glass',(240,120,0)),('Half-height hub wall',(20,150,60)),('Desk screen',(200,0,120)),
('Table outline',(60,60,200)),('Door (standard width)',(0,200,200)),('Window',(120,120,120)),('BenQ display',(230,0,0)),('Platform (dais)',(255,190,0))]
for i,(t,c) in enumerate(items):
    X=15+(i%4)*450; Y=45+(i//4)*34; ld.rectangle((X,Y+4,X+40,Y+18),fill=c); ld.text((X+50,Y),t,fill='black',font=FS)
out=Image.new('RGB',(img.width,img.height+190),'white'); out.paste(img,(0,0)); out.paste(L,(0,img.height)); out.save(sys.argv[3]); print(out.size)
