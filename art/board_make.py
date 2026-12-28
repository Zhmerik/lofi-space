# Вставляє у сцену літери й написи: python board_make.py signal.src ../hooks/font.ts ../hooks/signal.ts
import re,sys
src=open(sys.argv[1],encoding='utf-8').read(); font=open(sys.argv[2],encoding='utf-8').read()
G={}
for q in re.finditer(r"(?:'((?:\\.|[^'])+)'|([^\s'{},:]))\s*: '([0-9a-f]+)'",font): G[(q[1] or q[2]).replace('\\','')]=[int(x,16) for x in re.findall('..',q[3])]
same=re.search(r"SAME = '(.+?)'",font)[1]
for i in range(0,len(same),2): G[same[i]]=G[same[i+1]]
G['Д']=[int(x,16) for x in ('06','0a','0a','0a','0a','1f','11')]; G['Ц']=[0x12]*5+[0x1f,1]; G['<']=[2,4,8,16,8,4,2]
BOARDS={'cruiser':[('0123456789КМБ/<','0123456789KMB/<',1),('СИСТЕМА','SYSTEM',0),('РОБОТА','WORK',0),('ЗАПИТИ','PROMPTS',0),('ТОКЕНИ','TOKENS',0),('ЛІМІТИ','LIMITS',0),('5 ГОДИН','5 HOURS',1),('ТИЖДЕНЬ','WEEK',1),
 ('CLAUDE','CLAUDE',0),('ПРАЦЮЄ','WORKING',0),('ЧЕКАЄ','READY',0),('ФОКУС','FOCUS',1),('СПРАВИ','TASKS',1),('5 ГОД','5 HR',0),('ТИЖД','WEEK',0),('ЧАТ','CHAT',0),('ОСЦИЛОГРАФ','SCOPE',0),('ОРБІТА','ORBIT',0),
 ('НОВИЙ ЧЕРЕЗ','RESETS IN',2),('ГОД','H',1),('ДН','D',1),('ВИМК','OFF',0),('ТРИВАЄ','ON',0),('ПАУЗА','BREAK',0),('%','%',0)],
'signal':[('0123456789КМ:/<','0123456789KM:/<',1),('СТАНЦІЯ','STATION',1),('РОБОТА','WORK',0),('ЗАПИТИ','PROMPTS',0),('ТОКЕНИ','TOKENS',0),('5 ГОДИН','5 HOURS',1),('ТИЖДЕНЬ','WEEK',1),('ЧАТ','CHAT',1),
 ('ПРИЙОМ','RECEIVING',2),('ТИША','SILENCE',2),('СПРАВИ','TASKS',1),('ФОКУС','FOCUS',1),('НОВИЙ ЧЕРЕЗ','RESETS IN',2),('ГОД','H',1),('ДН','D',1),('ПАУЗА','BREAK',1),('ЕФІР','SIGNAL',1),('%','%',1)]}
L=BOARDS['signal' if 'signal' in sys.argv[1] else 'cruiser']
chars=[' ']; A=[]; B=[]
for l in L:
    for t in l[:2]:
        for c in t:
            # однакові за формою літери двох мов — один запис
            if c not in chars and not (c in G and any(k!=' ' and G[k]==G[c] for k in chars)): chars.append(c)
def idx(c): return 0 if c==' ' else next(i for i,k in enumerate(chars) if k!=' ' and G[k]==G[c])
for c in chars:
    if c==' ': A.append(0); B.append(3<<10); continue
    r=(G[c]+[0]*7)[:7]; o=0
    for x in r: o|=x
    dig=c.isdigit(); f=0 if dig else next(i for i in range(5) if o&(16>>i)); la=4 if dig else 4-next(i for i in range(5) if o&(1<<i)); r=[(x<<f)&31 for x in r]
    A.append(sum(x<<(5*(4-i)) for i,x in enumerate(r[:5]))); B.append((r[5]<<5)|r[6]|((la-f+1)<<10))
T=[]
for l in L:
    for t in l[:2]:
        q=[idx(c)+1 for c in t]+[0]*(15-len(t)); T+=[sum(v<<(6*k) for k,v in enumerate(q[j:j+5])) for j in (0,5,10)]
assert len(chars)<63
def tab(n,v,per=12): return f"const {n} = table([\n"+''.join('  '+', '.join(hex(x) if x>9 else str(x) for x in v[i:i+per])+',\n' for i in range(0,len(v),per))+"], 'int')\n"
gen=("// Написи на приладах: літери п'ять на сім (верхні п'ять рядків, решта з шириною) і самі слова, по п'ять літер у числі.\n"
 +tab('TOP',A)+tab('LOW',B)+tab('SAID',T)+"// 0 — посередині, 1 — від лівого краю, 2 — до правого.\n"+f"const SEAT = table([{', '.join(str(l[2]) for l in L)}], 'int')\n")
src=re.sub(r"/\*GEN\*/",lambda _:gen,src); open(sys.argv[3],'w',encoding='utf-8',newline='\n').write(src); print(len(chars),'літер',len(L),'написів',len(A)+len(B)+len(T)+len(L),'чисел')
