# PETRO - real hardware, rev 1.1

(c) 2026 Peter Negenborn & Robin van den IJssel

2-layer board, 250 x 256 mm, all through-hole. Routed, DRC: 0 unconnected, 0 shorts, 0 clearance errors.

## Files
- `petro_gerbers.zip`   Gerbers + Excellon drill: upload as-is to JLCPCB / PCBWay (2 layers, 1.6 mm, 1 oz)
- `petro_bom.csv`       parts list
- `petro_connections.md` every chip pin and its net
- `petro.kicad_pcb/.kicad_pro`  KiCad 7 board (open in KiCad to view or edit)
- `petro_top.png`, `petro_bottom.png`  previews
- `mcu/petro_led.hex`   ATmega328P firmware, `mcu/petro_led.c` source, `mcu/sim.c` simavr test bench
- `design.py` netlist (single source of truth), `pcb.py` placement, `petro.dsn/.ses` Freerouting in/out

## How it works
Z80 + 27C256 (0000-7FFF) + 62256 (8000-FFFF). 74HC139 memory decode, 74HC138 I/O decode:
IN 00h = keys (74HC540, pressed = 1), OUT 02h = byte to the LED controller (74HC574 latch), OUT 03h = frame start.
Every 50 Hz interrupt the Z80 firmware sends 256 brightness bytes + 1 tone byte.
The ATmega328P multiplexes the matrix (74HC154 + 16x BC327 rows, 2x 74HC595 + 2x ULN2803 + 68R columns,
6-bit gamma corrected PWM, ~80 Hz refresh), plays the tone on the piezo and gives the Z80 its 50 Hz /INT.

## Building
1. Solder sockets for all chips. LEDs: short leg (cathode) = square pad.
2. Program the ATmega with a USBasp on the ISP header (J2):
   avrdude -c usbasp -p m328p -U lfuse:w:0xFF:m -U hfuse:w:0xD9:m -U efuse:w:0xFD:m -U flash:w:mcu/petro_led.hex
3. In the PETRO dev station click **EPROM .BIN** and burn the image into a 27C256
   (JP1 + JP2 on 1-2) or an AT28C256 EEPROM (JP1 + JP2 on 2-3).
4. Power: 9 V DC, centre positive, at least 1 A. Put a clip-on heatsink on the 7805.

## First power-up checks
- Without the Z80 the ATmega already scans the (empty) matrix and pulses /INT at 50 Hz.
- Columns mirrored? Set COLUMNS_REVERSED to 1 in mcu/petro_led.c and rebuild:
  avr-gcc -mmcu=atmega328p -Os -o petro_led.elf petro_led.c && avr-objcopy -O ihex -R .eeprom petro_led.elf petro_led.hex
- Keys: J3..J7 accept real illuminated arcade buttons (1 = key, 2 = GND, 3 = +5 V; lamp between 3 and 1).

## Not verified in hardware
This is rev 1.1 and nobody has built it yet. The netlist was checked against the KiCad libraries pin by pin.
The LED controller was simulated cycle by cycle (simavr), except for the BCM timer, which follows the ATmega328P datasheet.
Expect a possible bodge wire on a first board.
