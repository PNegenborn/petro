import pcbnew, sys, re
sys.path.insert(0, '.')
import kilib
b = pcbnew.LoadBoard(sys.argv[1])
ses = kilib.parse(open(sys.argv[2]).read())
def find(n, key):
    for x in n:
        if isinstance(x, list) and x and x[0] == key: return x
def findall(n, key): return [x for x in n if isinstance(x, list) and x and x[0] == key]
routes = find(ses, 'routes')
res = find(routes, 'resolution'); scale = int(res[2])            # units per um
lib = find(routes, 'library_out')
vias = {}
for ps in findall(lib, 'padstack'):
    d = int(re.search(r'_(\d+):(\d+)_um', ps[1]).group(1)); dr = int(re.search(r'_(\d+):(\d+)_um', ps[1]).group(2))
    vias[ps[1]] = (d, dr)
nets = {n.GetNetname(): n for n in b.GetNetsByName().values()}
def pt(x, y): return pcbnew.VECTOR2I(int(int(x) * 1000 / scale), int(-int(y) * 1000 / scale))   # um*scale -> nm
layer = {'F.Cu': pcbnew.F_Cu, 'B.Cu': pcbnew.B_Cu}
nt = nv = skipped = 0
for net in findall(find(routes, 'network_out'), 'net'):
    name = net[1]; ni = nets[name]
    for w in findall(net, 'wire'):
        t = find(w, 'type')
        if t and t[1] in ('fix', 'protect'): skipped += 1; continue
        path = find(w, 'path'); L = layer[path[1]]; width = int(path[2]) * 1000 // scale
        c = path[3:]
        for k in range(0, len(c) - 2, 2):
            tr = pcbnew.PCB_TRACK(b)
            tr.SetStart(pt(c[k], c[k + 1])); tr.SetEnd(pt(c[k + 2], c[k + 3]))
            tr.SetWidth(width); tr.SetLayer(L); tr.SetNet(ni); b.Add(tr); nt += 1
    for v in findall(net, 'via'):
        d, dr = vias[v[1]]
        via = pcbnew.PCB_VIA(b)
        via.SetPosition(pt(v[2], v[3])); via.SetWidth(d * 1000); via.SetDrill(dr * 1000)
        via.SetLayerPair(pcbnew.F_Cu, pcbnew.B_Cu); via.SetNet(ni); b.Add(via); nv += 1
print('tracks', nt, 'vias', nv, 'skipped fixed', skipped)
pcbnew.SaveBoard(sys.argv[3], b)
