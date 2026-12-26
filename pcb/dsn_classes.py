import re, sys
src, dst = sys.argv[1], sys.argv[2]
s = open(src).read()
m = re.search(r'\(class kicad_default ""(.*?)\(circuit', s, re.S)
names = m.group(1).split()
power = [n for n in names if n in ('VCC', 'GND', 'VIN', 'VRAW')]
led = [n for n in names if re.fullmatch(r'ROW\d+|COL\d+|CO\d+', n)]
rest = [n for n in names if n not in power and n not in led]
def cls(name, nets, width, clr, via):
    body = '\n      '.join(' '.join(nets[i:i + 12]) for i in range(0, len(nets), 12))
    return f'''(class {name}
      {body}
      (circuit
        (use_via {via})
      )
      (rule
        (width {width})
        (clearance {clr})
      )
    )'''
start = s.index('(class kicad_default')
# find matching paren of the class block
d = 0
for k in range(start, len(s)):
    if s[k] == '(': d += 1
    elif s[k] == ')':
        d -= 1
        if d == 0: end = k + 1; break
new = '\n    '.join([cls('kicad_default', rest, 300, 200, 'Via[0-1]_800:400_um'),
                     cls('power', power, 1000, 250, 'Via[0-1]_1000:500_um'),
                     cls('led', led, 600, 200, 'Via[0-1]_800:400_um')])
s = s[:start] + new + s[end:]
vias = '''(padstack "Via[0-1]_800:400_um"
      (shape (circle F.Cu 800))
      (shape (circle B.Cu 800))
      (attach off)
    )
    (padstack "Via[0-1]_1000:500_um"
      (shape (circle F.Cu 1000))
      (shape (circle B.Cu 1000))
      (attach off)
    )
    (padstack "Via[0-1]_600:300_um"'''
s = s.replace('(padstack "Via[0-1]_600:300_um"', vias, 1)
s = re.sub(r'\(via\s+"?Via\[0-1\]_600:300_um"?\)', '(via "Via[0-1]_800:400_um" "Via[0-1]_1000:500_um")', s)
open(dst, 'w').write(s)
print('classes: default', len(rest), 'power', len(power), 'led', len(led))
