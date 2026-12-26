"""Build the PETRO PCB (placement, fixed matrix wiring, outline, silkscreen)."""
import json, os, sys, uuid
import pcbnew
import design

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out/petro.kicad_pcb'
FPLIB = '/usr/share/kicad/footprints/'
W, H = 250.0, 256.0
mm = pcbnew.FromMM
V = lambda x, y: pcbnew.VECTOR2I(mm(x), mm(y))

# footprint overrides for easier hand soldering
design.comps['Q1']  # sanity
for j in range(16):
    design.comps[f'Q{1 + j}']['fp'] = 'Package_TO_SOT_THT:TO-92_Inline_Wide'

LX = lambda i: 16.0 + 9.0 * i
LY = lambda j: 22.0 + 9.0 * j
ROWY = lambda j: LY(j) - 4.5          # row bus between the LED rows
QX = 162.0                            # collector x of the row transistors
VBUS_X = QX + 5.08                    # emitters, VCC bus

place = {}   # ref -> (x, y, rot)  (footprint origin)
for j in range(16):
    for i in range(16):
        place[f'D{1 + j * 16 + i}'] = (LX(i) - 1.27, LY(j), 0)
    place[f'Q{1 + j}'] = (QX, ROWY(j), 0)
    place[f'R{30 + j}'] = (171.0, LY(j), 0)
for i in range(16):
    place[f'R{10 + i}'] = (LX(i) - 1.27, 165.0, 270)       # pad2 below

# row decoder and logic block (right side)
place['U9'] = (190.0, 22.0, 0)
place['C18'] = (212.0, 24.0, 90)       # U9 decoupling
place['R2'] = (212.0, 30.0, 270)
place['U1'] = (190.0, 62.0, 0)          # Z80
place['C10'] = (212.0, 58.0, 0)
place['U2'] = (222.0, 62.0, 0)          # EPROM
place['C11'] = (226.0, 57.0, 0)
place['JP1'] = (244.0, 64.0, 0)
place['JP2'] = (244.0, 76.0, 0)
place['U3'] = (222.0, 104.0, 0)         # RAM
place['C12'] = (226.0, 99.0, 0)
place['U4'] = (190.0, 118.0, 0)         # 74HC139
place['C13'] = (186.0, 114.0, 0)
place['U5'] = (204.0, 118.0, 0)         # 74HC138
place['C14'] = (200.0, 114.0, 0)
place['U6'] = (190.0, 145.0, 0)         # 74HC540
place['C15'] = (186.0, 141.0, 0)
place['U7'] = (204.0, 145.0, 0)         # 74HC574
place['C16'] = (200.0, 141.0, 0)
place['U8'] = (222.0, 145.0, 0)         # ATmega
place['C17'] = (216.0, 150.0, 90)
place['C3'] = (233.0, 178.0, 0)        # AREF
place['Y1'] = (237.0, 147.0, 270)
place['C1'] = (243.0, 145.0, 270)
place['C2'] = (243.0, 156.0, 270)
place['R1'] = (237.0, 172.0, 0)
place['J2'] = (238.0, 183.0, 0)         # ISP
place['X1'] = (204.0, 188.0, 0)         # 4 MHz can (pads at y and y-7.62)
place['C21'] = (217.0, 186.0, 90)

# Z80 support
place['R60'] = (178.0, 172.0, 0)
place['R61'] = (178.0, 176.0, 0)
place['R62'] = (178.0, 180.0, 0)
place['R63'] = (178.0, 184.0, 0)
place['R64'] = (178.0, 188.0, 0)
place['C4'] = (193.0, 194.0, 0)
place['D280'] = (178.0, 192.0, 0)
place['SW6'] = (196.0, 200.0, 0)        # reset button

# sound
place['BZ1'] = (226.0, 205.0, 0)
place['R65'] = (178.0, 196.0, 0)

# power
place['J1'] = (236.0, 236.0, 180)
place['D281'] = (193.0, 222.0, 0)
place['C5'] = (212.0, 222.0, 0)
place['U14'] = (196.0, 238.0, 0)
place['C22'] = (190.0, 246.0, 0)
place['C6'] = (210.0, 238.0, 0)
place['C7'] = (159.0, 176.0, 0)        # reservoir at the row drivers
place['R66'] = (178.0, 214.0, 0)
place['D282'] = (178.0, 220.0, 0)

# column drivers (below the matrix, right half)
place['U12'] = (104.0, 190.0, 90)
place['U13'] = (130.0, 190.0, 90)
place['U10'] = (106.0, 208.0, 90)
place['C19'] = (101.0, 211.0, 90)
place['U11'] = (132.0, 208.0, 90)
place['C20'] = (127.0, 211.0, 90)

# keys
KEYC = {'UP': (70.0, 197.0), 'DOWN': (70.0, 229.0), 'LEFT': (54.0, 213.0), 'RIGHT': (86.0, 213.0), 'FIRE': (24.0, 213.0)}
LAMP = {'UP': (66.0, 187.0), 'DOWN': (66.0, 239.5), 'LEFT': (40.5, 213.0), 'RIGHT': (90.0, 222.0), 'FIRE': (14.0, 201.0)}
for k, name in enumerate(design.KEYS):
    cx, cy = KEYC[name]
    place[f'SW{1 + k}'] = (cx - 6.25, cy - 2.5, 0)
    lx, ly = LAMP[name]
    place[f'D{270 + k}'] = (lx, ly, 0)
    place[f'R{50 + k}'] = (106.0 + k * 0, 222.0 + k * 0, 0)
    place[f'J{3 + k}'] = (14.0 + k * 9.0, 249.0, 90)
for k in range(5):
    place[f'R{50 + k}'] = (104.0 + 9 * (k % 3), 226.0 + 6 * (k // 3), 0)
    place[f'R{55 + k}'] = (104.0 + 9 * (k % 3) + 0, 238.0 + 6 * (k // 3), 0)
for k in range(5):
    place[f'R{50 + k}'] = (138.0 + 0, 222.0 + 5 * k, 0)
    place[f'R{55 + k}'] = (104.0, 222.0 + 5 * k, 0)

# mounting holes
place['H1'] = (5.0, 5.0, 0)
place['H2'] = (W - 5.0, 5.0, 0)
place['H3'] = (5.0, H - 5.0, 0)
place['H4'] = (W - 5.0, H - 5.0, 0)


def build():
    board = pcbnew.BOARD()
    nets = {}

    def net(name):
        if name not in nets:
            n = pcbnew.NETINFO_ITEM(board, name)
            board.Add(n)
            nets[name] = n
        return nets[name]

    missing = [r for r in design.comps if r not in place]
    if missing:
        raise SystemExit('not placed: ' + ', '.join(missing))

    for ref, c in design.comps.items():
        lib, name = c['fp'].split(':')
        fp = pcbnew.FootprintLoad(FPLIB + lib + '.pretty', name)
        fp.SetReference(ref)
        fp.SetValue(c['value'])
        x, y, rot = place[ref]
        fp.SetPosition(V(x, y))
        fp.SetOrientationDegrees(rot)
        board.Add(fp)
        for p in fp.Pads():
            n = c['pins'].get(p.GetNumber())
            if n:
                p.SetNet(net(n))
        if ref.startswith('D') and int(ref[1:]) <= 256:
            fp.Reference().SetVisible(False)
        fp.Value().SetVisible(False)

    def track(x1, y1, x2, y2, width, layer, netname):
        t = pcbnew.PCB_TRACK(board)
        t.SetStart(V(x1, y1)); t.SetEnd(V(x2, y2))
        t.SetWidth(mm(width)); t.SetLayer(layer); t.SetNet(net(netname)); t.SetLocked(True)
        board.Add(t)

    # ---- fixed matrix wiring ----
    for j in range(16):
        y = ROWY(j)
        track(LX(0) + 1.27, y, QX, y, 0.8, pcbnew.F_Cu, f'ROW{j}')
        for i in range(16):
            track(LX(i) + 1.27, LY(j), LX(i) + 1.27, y, 0.6, pcbnew.F_Cu, f'ROW{j}')
    for i in range(16):
        track(LX(i) - 1.27, LY(0), LX(i) - 1.27, 165.0, 0.6, pcbnew.B_Cu, f'COL{i}')
    track(VBUS_X, ROWY(0), VBUS_X, ROWY(15), 1.2, pcbnew.B_Cu, 'VCC')

    # ---- outline ----
    def edge(x1, y1, x2, y2):
        s = pcbnew.PCB_SHAPE(board)
        s.SetShape(pcbnew.SHAPE_T_SEGMENT)
        s.SetStart(V(x1, y1)); s.SetEnd(V(x2, y2)); s.SetLayer(pcbnew.Edge_Cuts); s.SetWidth(mm(0.1))
        board.Add(s)
    edge(0, 0, W, 0); edge(W, 0, W, H); edge(W, H, 0, H); edge(0, H, 0, 0)

    # ---- silkscreen ----
    def text(s, x, y, size=1.5, layer=pcbnew.F_SilkS, bold=True, just=None):
        t = pcbnew.PCB_TEXT(board)
        t.SetText(s); t.SetPosition(V(x, y)); t.SetLayer(layer)
        t.SetTextSize(V(size, size)); t.SetTextThickness(mm(size * (0.18 if bold else 0.12)))
        if just == 'left': t.SetHorizJustify(pcbnew.GR_TEXT_H_ALIGN_LEFT)
        if just == 'right': t.SetHorizJustify(pcbnew.GR_TEXT_H_ALIGN_RIGHT)
        if layer == pcbnew.B_SilkS: t.SetMirrored(True)
        board.Add(t)
    text('PETRO  16x16 LED GAME BOARD', 14, 8, 3.0, just='left')
    text('Z80 @ 4 MHz   REV 1.1', 236, 8, 2.0, just='right')
    text('(c) 2026 PETER NEGENBORN & ROBIN VAN DEN IJSSEL', 125, 253.6, 1.6)
    for i in range(16):
        text(str(i), LX(i), 16.0 - 0.0, 1.0) if False else None
    for k, name in enumerate(design.KEYS):
        cx, cy = KEYC[name]
        text(name, cx, cy + 8.6, 1.4)
        text(name, 14.0 + k * 9.0, 244.0, 1.0)
    text('EXT BUTTONS: 1=KEY 2=GND 3=+5V (lamp 3-1)', 14, 240.5, 0.9, just='left')
    text('JP1 JP2: 1-2 = 27C256   2-3 = AT28C256', 236, 99.0, 0.9)
    text('ISP', 241, 178.5, 1.2)
    text('RESET', 199.0, 208.5, 1.2)
    text('9V DC +', 236, 226.0, 1.2)
    text('ROW 15 = PLAYER (GREEN)', 83.0, 161.0, 1.2)
    text('PETRO', 125, 160, 2.0, layer=pcbnew.B_SilkS)
    text('Z80 + ATMEGA328 LED CONTROLLER - 2 LAYER', 125, 168, 1.5, layer=pcbnew.B_SilkS)

    os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
    board.SetFileName(OUT)
    pcbnew.SaveBoard(OUT, board)
    return board


def write_project():
    pro = os.path.splitext(OUT)[0] + '.kicad_pro'
    data = {
        "board": {"design_settings": {
            "defaults": {"board_outline_line_width": 0.1, "copper_line_width": 0.2},
            "rules": {"min_clearance": 0.2, "min_track_width": 0.25, "min_via_diameter": 0.6, "min_through_hole_diameter": 0.3,
                      "min_copper_edge_clearance": 0.5, "min_hole_clearance": 0.25, "min_hole_to_hole": 0.25},
            "track_widths": [0.0, 0.3, 0.5, 0.8, 1.2],
            "via_dimensions": [{"diameter": 0.0, "drill": 0.0}, {"diameter": 0.8, "drill": 0.4}],
        }},
        "meta": {"filename": os.path.basename(pro), "version": 1},
        "net_settings": {
            "classes": [
                {"name": "Default", "clearance": 0.2, "track_width": 0.3, "via_diameter": 0.8, "via_drill": 0.4,
                 "diff_pair_gap": 0.25, "diff_pair_width": 0.2, "line_style": 0, "microvia_diameter": 0.3, "microvia_drill": 0.1,
                 "pcb_color": "rgba(0, 0, 0, 0.000)", "schematic_color": "rgba(0, 0, 0, 0.000)", "wire_width": 6, "bus_width": 12},
                {"name": "Power", "clearance": 0.25, "track_width": 1.0, "via_diameter": 1.0, "via_drill": 0.5,
                 "diff_pair_gap": 0.25, "diff_pair_width": 0.2, "line_style": 0, "microvia_diameter": 0.3, "microvia_drill": 0.1,
                 "pcb_color": "rgba(0, 0, 0, 0.000)", "schematic_color": "rgba(0, 0, 0, 0.000)", "wire_width": 6, "bus_width": 12},
                {"name": "LED", "clearance": 0.2, "track_width": 0.6, "via_diameter": 0.9, "via_drill": 0.45,
                 "diff_pair_gap": 0.25, "diff_pair_width": 0.2, "line_style": 0, "microvia_diameter": 0.3, "microvia_drill": 0.1,
                 "pcb_color": "rgba(0, 0, 0, 0.000)", "schematic_color": "rgba(0, 0, 0, 0.000)", "wire_width": 6, "bus_width": 12},
            ],
            "meta": {"version": 3},
            "net_colors": None,
            "netclass_assignments": None,
            "netclass_patterns": [
                {"netclass": "Power", "pattern": "VCC"}, {"netclass": "Power", "pattern": "GND"},
                {"netclass": "Power", "pattern": "VIN"}, {"netclass": "Power", "pattern": "VRAW"},
                {"netclass": "LED", "pattern": "ROW*"}, {"netclass": "LED", "pattern": "COL[0-9]*"}, {"netclass": "LED", "pattern": "CO[0-9]*"},
            ],
        },
    }
    json.dump(data, open(pro, 'w'), indent=2)


if __name__ == '__main__':
    write_project()
    build()
    print('saved', OUT)
