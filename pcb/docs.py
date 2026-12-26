import pcbnew, design, collections, csv, kilib
b = pcbnew.LoadBoard('out/petro_final.kicad_pcb')
# independent check: board pad nets == design nets
bad = 0
for fp in b.GetFootprints():
    c = design.comps[fp.GetReference()]
    for p in fp.Pads():
        want = c['pins'].get(p.GetNumber(), '')
        got = p.GetNetname()
        if want != got: bad += 1; print('MISMATCH', fp.GetReference(), p.GetNumber(), want, got)
print('pad/net mismatches:', bad, ' footprints:', len(b.GetFootprints()))
# BOM
DESC = {'Z84C0004PEC': 'Z80 CPU 4 MHz, DIP-40', '27C256': 'EPROM 32K x 8 (or AT28C256), DIP-28 600 mil', '62256': 'SRAM 32K x 8, DIP-28 600 mil',
        '74HC154': '4-to-16 decoder, DIP-24 600 mil (e.g. CD74HC154E)', 'ATmega328P-PU': 'AVR MCU, DIP-28 300 mil (program with ISP)',
        '4.000MHz': 'crystal oscillator can, DIP-8 size, 5 V', '16MHz': 'crystal HC-49', 'BC327-25': 'PNP transistor TO-92',
        'L7805CV': '5 V regulator TO-220 + clip-on heatsink', 'piezo': 'passive piezo transducer 12 mm, 7.6 mm pitch'}
groups = collections.OrderedDict()
for ref, c in design.comps.items():
    if ref.startswith('H'): continue
    key = (c['value'], c['fp'].split(':')[1])
    groups.setdefault(key, []).append(ref)
with open('out/petro_bom.csv', 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['Qty', 'Value', 'Description', 'Footprint', 'References'])
    for (val, fpn), refs in groups.items():
        w.writerow([len(refs), val, DESC.get(val, ''), fpn, ' '.join(refs) if len(refs) < 40 else f'{refs[0]}..{refs[-1]}'])
    w.writerow([]); w.writerow(['', 'Sockets', 'DIP sockets recommended: 1x40, 3x28 (600 mil), 1x28 (300 mil), 1x24 (600 mil), 2x20, 2x18, 4x16', '', ''])
    w.writerow(['', 'Jumpers', '2x jumper caps for JP1/JP2', '', ''])
print('BOM lines', len(groups))
# connection list per IC
with open('out/petro_connections.md', 'w') as f:
    f.write('# PETRO - connections per chip\n\n(c) 2026 Peter Negenborn & Robin van den IJssel\n\n')
    for ref, c in design.comps.items():
        if not (ref.startswith('U') or ref.startswith('X') or ref.startswith('J')): continue
        names = {nu: nm for nm, nu, _ in kilib.pins(c['lib'], c['sym'])}
        f.write(f'## {ref} {c["value"]}  {c["desc"]}\n\n| pin | name | net |\n|---|---|---|\n')
        for pin in sorted(c['pins'], key=lambda x: int(x)):
            f.write(f'| {pin} | {names.get(pin, "").replace("~{", "/").replace("}", "")} | {c["pins"][pin]} |\n')
        f.write('\n')
