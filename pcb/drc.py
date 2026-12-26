import pcbnew, sys, re, collections
b = pcbnew.LoadBoard(sys.argv[1])
out = sys.argv[2]
pcbnew.WriteDRCReport(b, out, pcbnew.EDA_UNITS_MILLIMETRES, True)
txt = open(out).read()
types = collections.Counter(re.findall(r'^\[(\w+)\]', txt, re.M))
print(dict(types))
m = re.search(r'\*\* Found (\d+) unconnected pads \*\*', txt); print('unconnected:', m.group(1) if m else '?')
skip = set(sys.argv[3].split(',')) if len(sys.argv) > 3 else {'silk_over_copper', 'silk_overlap', 'silk_edge_clearance', 'lib_footprint_issues', 'lib_footprint_mismatch', 'unconnected_items', 'text_thickness','text_height'}
blocks = re.split(r'\n(?=\[)', txt)
n = 0
for bl in blocks:
    mm = re.match(r'\[(\w+)\]', bl)
    if not mm or mm.group(1) in skip: continue
    n += 1
    if n <= int(sys.argv[4]) if len(sys.argv) > 4 else n <= 30: print(' '.join(bl.split())[:230])
