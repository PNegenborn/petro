import re, functools
SYM='/usr/share/kicad/symbols/'
def tokenize(s):
    return re.findall(r'\(|\)|"(?:[^"\\]|\\.)*"|[^\s()"]+', s)
def parse(s):
    toks=tokenize(s); pos=0
    def p():
        nonlocal pos
        t=toks[pos]; pos+=1
        if t=='(':
            l=[]
            while toks[pos]!=')': l.append(p())
            pos+=1; return l
        return t[1:-1] if t.startswith('"') else t
    return p()
@functools.lru_cache(None)
def lib(name):
    return parse(open(SYM+name+'.kicad_sym').read())
def find(libname, sym):
    L=lib(libname)
    for e in L:
        if isinstance(e,list) and e[0]=='symbol' and e[1]==sym: return e
    raise KeyError(libname+':'+sym)
def props(e):
    return {x[1]:x[2] for x in e if isinstance(x,list) and x[0]=='property'}
def pins(libname, sym):
    e=find(libname,sym)
    for x in e:
        if isinstance(x,list) and x[0]=='extends': return pins(libname,x[1])
    out=[]
    def walk(n):
        for x in n:
            if isinstance(x,list):
                if x[0]=='pin':
                    nm=[y for y in x if isinstance(y,list) and y[0]=='name'][0][1]
                    nu=[y for y in x if isinstance(y,list) and y[0]=='number'][0][1]
                    out.append((nm,nu,x[1]))
                else: walk(x)
    walk(e); return out
def footprint(libname,sym):
    e=find(libname,sym); p=props(e)
    if p.get('Footprint'): return p['Footprint']
    for x in e:
        if isinstance(x,list) and x[0]=='extends': return footprint(libname,x[1])
    return ''
