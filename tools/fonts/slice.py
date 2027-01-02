# 把「少見字」的字型切成一小包一小包（照教材裡出現的次數排），用到哪一包才下載哪一包
import re,glob,os,sys
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from fontTools.ttLib import TTFont
from fontTools import subset
G='/home/user/mandamy-class/games/'; SRC='/tmp/round-x.ttf'
def rng(cs):
    cs=sorted(cs); o=[]; i=0
    while i<len(cs):
        j=i
        while j+1<len(cs) and cs[j+1]==cs[j]+1: j+=1
        o.append('U+%X'%cs[i] if i==j else 'U+%X-%X'%(cs[i],cs[j])); i=j+1
    return ','.join(o)
def make(a):
    k,cs=a; o=subset.Options(); o.layout_features=['*']; o.name_IDs=['*']; o.notdef_outline=True; o.flavor='woff2'; o.drop_tables+=['vhea','vmtx','VVAR','BASE']
    f=TTFont(SRC); s=subset.Subsetter(o); s.populate(unicodes=cs); s.subset(f); f.flavor='woff2'; p=G+'fonts/round-%d.woff2'%k; f.save(p); return k,len(cs),os.path.getsize(p)
if __name__=='__main__':
    f=TTFont(sys.argv[1]); f.flavor=None; f.save(SRC); B=sorted(f.getBestCmap())
    t=''.join(open(x,encoding='utf8').read() for x in glob.glob('/home/user/mandamy-class/content/**/*.json',recursive=True)+['/home/user/mandamy-class/data.js']); cn=Counter(t)
    han=[c for c in B if 0x3400<=c<=0x9fff]; oth=[c for c in B if c not in set(han)]; print('不是漢字',''.join(map(chr,oth)))
    Bs=set(B); seen={}; n=0; h6=re.compile(r'^[\u3400-\u9fff]{1,6}$')
    for x in sorted(glob.glob('/home/user/mandamy-class/content/*.json')):
        n+=1
        for w in re.findall(r'"left": ?"([^"]+)"',open(x,encoding='utf8').read()):
            if h6.match(w):
                for c in w: seen.setdefault(ord(c),n)
    han.sort(key=lambda c:(seen.get(c,9999),-cn[chr(c)],c)); L=[han[i:i+150] for i in range(0,len(han),150)]; L[0]=oth+L[0]
    if len(L[-1])<70: L[-2]+=L.pop()
    with ProcessPoolExecutor(4) as ex: r=list(ex.map(make,[(k+1,c) for k,c in enumerate(L)]))
    for x in r: print(x[0],x[1],x[2]//1024,'KB')
    css='\n'.join('@font-face{ font-family:"MM Round"; src:url(fonts/round-%d.woff2) format("woff2"); font-weight:500 800; font-display:swap; unicode-range:%s; }'%(k+1,rng(c)) for k,c in enumerate(L)); open('/tmp/slices.css','w').write(css); print('CSS',len(css)//1024,'KB','共',sum(x[2] for x in r)//1024,'KB', '第一包：',''.join(map(chr,L[0][-200:][:60])))
