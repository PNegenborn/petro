"""PETRO 16x16 LED game board - hardware design (single source of truth).

Every connection is made by symbol pin NAME (looked up in the KiCad library),
so the schematic and the PCB are generated from the same data.
"""
import kilib

comps = {}   # ref -> dict(lib, sym, value, fp, pins{pinnumber: net}, desc)

def add(ref, lib, sym, value, fp=None, conn=None, byNumber=None, desc=''):
    pins = kilib.pins(lib, sym)
    names = {}
    for nm, nu, _ in pins:
        names.setdefault(nm, []).append(nu)
    c = dict(lib=lib, sym=sym, value=value, fp=fp or kilib.footprint(lib, sym), pins={}, desc=desc, allpins=[nu for _, nu, _ in pins])
    for nm, net in (conn or {}).items():
        if nm not in names:
            raise KeyError(f'{ref}: no pin named {nm} in {lib}:{sym}')
        for nu in names[nm]:
            c['pins'][nu] = net
    for nu, net in (byNumber or {}).items():
        c['pins'][str(nu)] = net
    comps[ref] = c
    return c

VCC, GND = 'VCC', 'GND'
A = [f'A{i}' for i in range(16)]
D = [f'D{i}' for i in range(8)]

# ------------------------------------------------------------------ CPU
add('U1', 'CPU', 'Z80CPU', 'Z84C0004PEC', 'Package_DIP:DIP-40_W15.24mm', dict(
    **{f'A{i}': A[i] for i in range(16)}, **{f'D{i}': D[i] for i in range(8)},
    VCC=VCC, GND=GND, **{'~{CLK}': 'CLK', '~{INT}': '/INT', '~{NMI}': '/NMI', '~{WAIT}': '/WAIT', '~{BUSRQ}': '/BUSRQ',
    '~{RESET}': '/RESET', '~{MREQ}': '/MREQ', '~{IORQ}': '/IORQ', '~{RD}': '/RD', '~{WR}': '/WR', '~{M1}': '/M1'}),
    desc='Z80 CPU, 4 MHz')

add('X1', 'Oscillator', 'CXO_DIP8', '4.000MHz', None, dict(EN=VCC, GND=GND, OUT='CLK', Vcc=VCC), desc='4 MHz oscillator can, DIP-8 size')

# EPROM socket: JP1/JP2 select 27C256 (default) or AT28C256 EEPROM
add('U2', 'Memory_EPROM', '27C256', '27C256', 'Package_DIP:DIP-28_W15.24mm', dict(
    **{f'A{i}': A[i] for i in range(14)}, **{f'D{i}': D[i] for i in range(8)},
    VPP='ROM_P1', A14='ROM_P27', VCC=VCC, GND=GND, **{'~{CE}': '/ROMCS', '~{OE}': '/RD'}),
    desc='27C256 EPROM (or AT28C256 with JP1/JP2 set to 2-3)')
add('JP1', 'Connector_Generic', 'Conn_01x03', 'ROM pin 1', 'Connector_PinHeader_2.54mm:PinHeader_1x03_P2.54mm_Vertical',
    byNumber={1: VCC, 2: 'ROM_P1', 3: A[14]}, desc='1-2: 27C256 (VPP=VCC)  2-3: 28C256 (A14)')
add('JP2', 'Connector_Generic', 'Conn_01x03', 'ROM pin 27', 'Connector_PinHeader_2.54mm:PinHeader_1x03_P2.54mm_Vertical',
    byNumber={1: A[14], 2: 'ROM_P27', 3: VCC}, desc='1-2: 27C256 (A14)  2-3: 28C256 (/WE high)')

add('U3', 'Memory_RAM', 'KM62256CLP', '62256', 'Package_DIP:DIP-28_W15.24mm', dict(
    **{f'A{i}': A[i] for i in range(15)}, **{f'Q{i}': D[i] for i in range(8)},
    VCC=VCC, GND=GND, **{'~{CS}': '/RAMCS', '~{OE}': '/RD', '~{WE}': '/WR'}), desc='32K static RAM at 8000h')

# memory decode: 74HC139 half A.  /MREQ enables, A15 selects ROM (0) or RAM (1)
add('U4', '74xx', '74LS139', '74HC139', 'Package_DIP:DIP-16_W7.62mm',
    byNumber={1: '/MREQ', 2: A[15], 3: GND, 4: '/ROMCS', 5: '/RAMCS', 15: VCC, 14: GND, 13: GND, 16: VCC, 8: GND},
    desc='memory decoder')

# I/O decode: 74HC138.  G1=/M1 (blocks INT ack), /G2A=/IORQ, /G2B=A7, A=A0, B=A1, C=/RD
#   O0 = IN 00h (keys)   O6 = OUT 02h (data to LED controller)   O7 = OUT 03h (frame start)
add('U5', '74xx', '74LS138', '74HC138', 'Package_DIP:DIP-16_W7.62mm', dict(
    A0=A[0], A1=A[1], A2='/RD', E1='/IORQ', E2=A[7], E3='/M1', O0='/KEYRD', O6='STB_DATA', O7='STB_FRAME', VCC=VCC, GND=GND),
    desc='I/O decoder')

# keys: inverting buffer so a pressed key reads as 1
add('U6', '74xx', '74LS540', '74HC540', 'Package_DIP:DIP-20_W7.62mm', dict(
    G1='/KEYRD', G2='/KEYRD', A0='KEY_UP', A1='KEY_DOWN', A2='KEY_LEFT', A3='KEY_RIGHT', A4='KEY_FIRE', A5=VCC, A6=VCC, A7=VCC,
    **{f'Y{i}': D[i] for i in range(8)}, VCC=VCC, GND=GND), desc='key input port 00h')

# data latch to the LED controller, clocked at the end of OUT (02h)
add('U7', '74xx', '74LS574', '74HC574', 'Package_DIP:DIP-20_W7.62mm', dict(
    OE=GND, Cp='STB_DATA', **{f'D{i}': D[i] for i in range(8)}, **{f'Q{i}': f'MD{i}' for i in range(8)}, VCC=VCC, GND=GND),
    desc='data latch port 02h')

# LED controller
add('U8', 'MCU_Microchip_ATmega', 'ATmega328P-P', 'ATmega328P-PU', None, {
    '~{RESET}/PC6': 'MCU_RST', 'XTAL1/PB6': 'XT1', 'XTAL2/PB7': 'XT2', 'VCC': VCC, 'AVCC': VCC, 'GND': GND, 'AREF': 'AREF',
    'PD0': 'MD0', 'PD1': 'MD1', 'PD2': 'STB_DATA', 'PD3': 'STB_FRAME', 'PD4': 'MD4', 'PD5': 'MD5', 'PD6': 'MD6', 'PD7': 'MD7',
    'PC4': 'MD2', 'PC5': 'MD3', 'PC0': 'ROW_A0', 'PC1': 'ROW_A1', 'PC2': 'ROW_A2', 'PC3': 'ROW_A3',
    'PB0': 'COL_OE', 'PB1': 'SPK', 'PB2': 'COL_LATCH', 'PB3': 'MOSI', 'PB4': '/INT', 'PB5': 'SCK'},
    desc='LED controller: display, 50 Hz interrupt, sound')
add('Y1', 'Device', 'Crystal', '16MHz', 'Crystal:Crystal_HC49-4H_Vertical', byNumber={1: 'XT1', 2: 'XT2'})
add('C1', 'Device', 'C', '22pF', 'Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm', byNumber={1: 'XT1', 2: GND})
add('C2', 'Device', 'C', '22pF', 'Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm', byNumber={1: 'XT2', 2: GND})
add('C3', 'Device', 'C', '100nF', 'Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm', byNumber={1: 'AREF', 2: GND})
add('R1', 'Device', 'R', '10k', 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal', byNumber={1: VCC, 2: 'MCU_RST'})
add('J2', 'Connector_Generic', 'Conn_02x03_Odd_Even', 'ISP', 'Connector_PinHeader_2.54mm:PinHeader_2x03_P2.54mm_Vertical',
    byNumber={1: '/INT', 2: VCC, 3: 'SCK', 4: 'MOSI', 5: 'MCU_RST', 6: GND}, desc='AVR ISP (MISO=PB4)')

# rows: 74HC154 selects one row, PNP high side switch
add('U9', '74xx', '74LS154', '74HC154', 'Package_DIP:DIP-24_W15.24mm', dict(
    A0='ROW_A0', A1='ROW_A1', A2='ROW_A2', A3='ROW_A3', E0=GND, E1=GND, VCC=VCC, GND=GND,
    **{f'S{j}': f'RB{j}' for j in range(16)}), desc='row decoder (600 mil DIP-24)')

# columns: 2x 74HC595 -> 2x ULN2803 -> 68R -> LED cathodes
add('U10', '74xx', '74HC595', '74HC595', 'Package_DIP:DIP-16_W7.62mm', {
    'SER': 'MOSI', 'SRCLK': 'SCK', 'RCLK': 'COL_LATCH', '~{OE}': 'COL_OE', '~{SRCLR}': VCC, "QH'": 'SER2', 'VCC': VCC, 'GND': GND,
    **{q: f'CI{i}' for i, q in enumerate(['QA', 'QB', 'QC', 'QD', 'QE', 'QF', 'QG', 'QH'])}}, desc='columns 0-7')
add('U11', '74xx', '74HC595', '74HC595', 'Package_DIP:DIP-16_W7.62mm', {
    'SER': 'SER2', 'SRCLK': 'SCK', 'RCLK': 'COL_LATCH', '~{OE}': 'COL_OE', '~{SRCLR}': VCC, 'VCC': VCC, 'GND': GND,
    **{q: f'CI{i + 8}' for i, q in enumerate(['QA', 'QB', 'QC', 'QD', 'QE', 'QF', 'QG', 'QH'])}}, desc='columns 8-15')
add('R2', 'Device', 'R', '10k', 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal', byNumber={1: VCC, 2: 'COL_OE'},
    desc='keeps columns off while the MCU resets')
add('U12', 'Transistor_Array', 'ULN2803A', 'ULN2803A', 'Package_DIP:DIP-18_W7.62mm', dict(
    **{f'I{k + 1}': f'CI{k}' for k in range(8)}, **{f'O{k + 1}': f'CO{k}' for k in range(8)}, GND=GND))
add('U13', 'Transistor_Array', 'ULN2803A', 'ULN2803A', 'Package_DIP:DIP-18_W7.62mm', dict(
    **{f'I{k + 1}': f'CI{k + 8}' for k in range(8)}, **{f'O{k + 1}': f'CO{k + 8}' for k in range(8)}, GND=GND))

for i in range(16):
    add(f'R{10 + i}', 'Device', 'R', '68R', 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal',
        byNumber={1: f'COL{i}', 2: f'CO{i}'}, desc=f'column {i} current')
for j in range(16):
    add(f'R{30 + j}', 'Device', 'R', '470R', 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal',
        byNumber={1: f'QB{j}', 2: f'RB{j}'}, desc=f'row {j} base')
    add(f'Q{1 + j}', 'Transistor_BJT', 'BC327', 'BC327-25', 'Package_TO_SOT_THT:TO-92_Inline_Wide', dict(E=VCC, B=f'QB{j}', C=f'ROW{j}'), desc=f'row {j} driver')

# the matrix: anode = row, cathode = column
for j in range(16):
    for i in range(16):
        add(f'D{1 + j * 16 + i}', 'Device', 'LED', 'green 5mm' if j == 15 else 'red 5mm', 'LED_THT:LED_D5.0mm',
            dict(A=f'ROW{j}', K=f'COL{i}'))

# keys with lamps.  Pressed: KEY_x = 0 V and the lamp LED lights through the switch.
KEYS = ['UP', 'DOWN', 'LEFT', 'RIGHT', 'FIRE']
for k, name in enumerate(KEYS):
    n = f'KEY_{name}'
    add(f'SW{1 + k}', 'Switch', 'SW_Push', name, 'Button_Switch_THT:SW_PUSH-12mm', byNumber={1: n, 2: GND})
    add(f'R{50 + k}', 'Device', 'R', '10k', 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal', byNumber={1: VCC, 2: n})
    add(f'R{55 + k}', 'Device', 'R', '330R', 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal', byNumber={1: VCC, 2: f'LAMP_{name}'})
    add(f'D{270 + k}', 'Device', 'LED', 'yellow 3mm' if name != 'FIRE' else 'red 3mm', 'LED_THT:LED_D3.0mm', dict(A=f'LAMP_{name}', K=n),
        desc=f'{name} key lamp')
    add(f'J{3 + k}', 'Connector_Generic', 'Conn_01x03', f'{name} ext', 'Connector_PinHeader_2.54mm:PinHeader_1x03_P2.54mm_Vertical',
        byNumber={1: n, 2: GND, 3: VCC}, desc='optional illuminated arcade button: switch 1-2, lamp 3-1')

# Z80 support
for ref, net in [('R60', '/INT'), ('R61', '/NMI'), ('R62', '/WAIT'), ('R63', '/BUSRQ'), ('R64', '/RESET')]:
    add(ref, 'Device', 'R', '10k', 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal', byNumber={1: VCC, 2: net})
add('C4', 'Device', 'C_Polarized', '10uF', 'Capacitor_THT:CP_Radial_D5.0mm_P2.50mm', byNumber={1: '/RESET', 2: GND})
add('D280', 'Device', 'D', '1N4148', 'Diode_THT:D_DO-35_SOD27_P7.62mm_Horizontal', byNumber={1: VCC, 2: '/RESET'})
add('SW6', 'Switch', 'SW_Push', 'RESET', 'Button_Switch_THT:SW_PUSH_6mm', byNumber={1: '/RESET', 2: GND})

# sound
add('R65', 'Device', 'R', '100R', 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal', byNumber={1: 'SPK', 2: 'SPK_R'})
add('BZ1', 'Device', 'Buzzer', 'piezo', 'Buzzer_Beeper:Buzzer_12x9.5RM7.6', byNumber={1: 'SPK_R', 2: GND}, desc='passive piezo transducer')

# power: 9 V DC jack -> Schottky -> 7805
add('J1', 'Connector', 'Barrel_Jack_Switch', '9V DC', 'Connector_BarrelJack:BarrelJack_Horizontal', byNumber={1: 'VRAW', 2: GND, 3: GND},
    desc='2.1 mm, centre positive, 7-12 V')
add('D281', 'Device', 'D', '1N5819', 'Diode_THT:D_DO-41_SOD81_P10.16mm_Horizontal', byNumber={1: 'VIN', 2: 'VRAW'})
add('U14', 'Regulator_Linear', 'L7805', 'L7805CV', 'Package_TO_SOT_THT:TO-220-3_Vertical', dict(IN='VIN', GND=GND, OUT=VCC),
    desc='with clip-on heatsink')
add('C5', 'Device', 'C_Polarized', '470uF 25V', 'Capacitor_THT:CP_Radial_D10.0mm_P5.00mm', byNumber={1: 'VIN', 2: GND})
add('C6', 'Device', 'C_Polarized', '220uF 10V', 'Capacitor_THT:CP_Radial_D8.0mm_P3.50mm', byNumber={1: VCC, 2: GND})
add('C7', 'Device', 'C_Polarized', '220uF 10V', 'Capacitor_THT:CP_Radial_D8.0mm_P3.50mm', byNumber={1: VCC, 2: GND}, desc='row driver reservoir')
add('R66', 'Device', 'R', '1k', 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal', byNumber={1: VCC, 2: 'PWR_LED'})
add('D282', 'Device', 'LED', 'green 3mm', 'LED_THT:LED_D3.0mm', dict(A='PWR_LED', K=GND), desc='power')

# decoupling, one per logic IC
for k, near in enumerate(['U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8', 'U9', 'U10', 'U11', 'X1', 'U14']):
    add(f'C{10 + k}', 'Device', 'C', '100nF', 'Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm', byNumber={1: VCC, 2: GND}, desc=f'decoupling {near}')

# mounting holes
for k in range(4):
    add(f'H{1 + k}', 'Mechanical', 'MountingHole', 'M3', 'MountingHole:MountingHole_3.2mm_M3')


def nets():
    n = {}
    for ref, c in comps.items():
        for pin, net in c['pins'].items():
            n.setdefault(net, []).append((ref, pin))
    return n


if __name__ == '__main__':
    n = nets()
    print(len(comps), 'components,', len(n), 'nets')
    for net, ps in sorted(n.items()):
        if len(ps) < 2:
            print('SINGLE-PIN NET', net, ps)
