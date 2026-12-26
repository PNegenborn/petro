# PETRO - Z80 16x16 LED game board

**Play it in your browser: https://pnegenborn.github.io/petro/**

![The PETRO board and development station](docs/screenshot.jpg)

Somewhere in the 90s, colleagues Peter and Robin had an idea: a Z80 board driving a
16x16 LED matrix (15 red rows, a green bottom row), five lit push buttons (a cross plus
FIRE), an EPROM with firmware, and a little macro language to write primitive games.
This is that board, rebuilt: as an authentic emulator in the browser, and as a real PCB.

## In the browser
Open `index.html` (no build step, no server needed) or use the link above.

- Write a program in the PETRO macro language, press **BURN & RUN** (Ctrl+Enter)
- It is compiled to Z80 assembly, assembled together with the firmware into a 27C256
  EPROM image and run on an emulated Z80 at 4 MHz with a 50 Hz interrupt
- Tabs: **Z80 LISTING** (what every line became), **EPROM HEX**, **MANUAL** (the whole language)
- **EPROM .BIN** downloads the 32K image for a real EPROM; **TURBO** runs the Z80 flat out
- Keys: arrows / WASD, Space / Z / Ctrl = fire, or click the buttons on the board

### Examples
Games: Meteor Storm, Snake, Simon, Breakout, Road Race, Tron.
Demos: basics; effects (spinning smiley, radar, matrix rain, starfield, fire);
top of the bill (plasma, ripples, rotozoomer, tunnel, fireworks); music (five tunes with animations).
Plus the **ZEXDOC** Z80 instruction exerciser: all 67 tests pass on the emulator.

```
var x
start:
  x = 0
move:
  clear
  led x,15,255        ; green player
  frame 5
  if x < 15 then x = x + 1
  if not key(FIRE) goto move
  burst x,7
  goto start
```

## Files
| File | What |
|---|---|
| `z80.js` | Z80 CPU emulator (passes ZEXDOC, 66/67 ZEXALL) |
| `asm.js` | two-pass Z80 assembler |
| `firmware.js` | EPROM firmware in Z80 assembly: LEDs, text, effects, rotozoom, fire, sound |
| `compiler.js` | macro language -> Z80 assembly |
| `machine.js` | the board: EPROM, RAM, key port, LED controller, 50 Hz interrupt |
| `board.js` | realistic board renderer |
| `games.js` | example programs |
| `pcb/` | the real hardware: KiCad 7 project, Gerbers, BOM, ATmega328P firmware |
| `zexdoc/` | how ZEXDOC was ported to the PETRO |

## Real hardware
`pcb/` holds a routed 2-layer, all through-hole board (250 x 256 mm): Z80 + 27C256 (or AT28C256)
+ 62256, 74HC glue logic, and an ATmega328P that multiplexes the matrix with 64 gamma corrected
brightness levels, makes the sound and gives the Z80 its 50 Hz interrupt.
DRC is clean, but **nobody has built one yet**. See `pcb/README.md`.

## License
MIT, (c) 2026 Peter Negenborn & Robin van den IJssel, except the ZEXDOC port
(Copyright (C) 1994 Frank D. Cringle, GPL v2). See `LICENSE`.
