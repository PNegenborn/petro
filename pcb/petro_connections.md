# PETRO - connections per chip

(c) 2026 Peter Negenborn & Robin van den IJssel

## U1 Z84C0004PEC  Z80 CPU, 4 MHz

| pin | name | net |
|---|---|---|
| 1 | A11 | A11 |
| 2 | A12 | A12 |
| 3 | A13 | A13 |
| 4 | A14 | A14 |
| 5 | A15 | A15 |
| 6 | /CLK | CLK |
| 7 | D4 | D4 |
| 8 | D3 | D3 |
| 9 | D5 | D5 |
| 10 | D6 | D6 |
| 11 | VCC | VCC |
| 12 | D2 | D2 |
| 13 | D7 | D7 |
| 14 | D0 | D0 |
| 15 | D1 | D1 |
| 16 | /INT | /INT |
| 17 | /NMI | /NMI |
| 19 | /MREQ | /MREQ |
| 20 | /IORQ | /IORQ |
| 21 | /RD | /RD |
| 22 | /WR | /WR |
| 24 | /WAIT | /WAIT |
| 25 | /BUSRQ | /BUSRQ |
| 26 | /RESET | /RESET |
| 27 | /M1 | /M1 |
| 29 | GND | GND |
| 30 | A0 | A0 |
| 31 | A1 | A1 |
| 32 | A2 | A2 |
| 33 | A3 | A3 |
| 34 | A4 | A4 |
| 35 | A5 | A5 |
| 36 | A6 | A6 |
| 37 | A7 | A7 |
| 38 | A8 | A8 |
| 39 | A9 | A9 |
| 40 | A10 | A10 |

## X1 4.000MHz  4 MHz oscillator can, DIP-8 size

| pin | name | net |
|---|---|---|
| 1 | EN | VCC |
| 4 | GND | GND |
| 5 | OUT | CLK |
| 8 | Vcc | VCC |

## U2 27C256  27C256 EPROM (or AT28C256 with JP1/JP2 set to 2-3)

| pin | name | net |
|---|---|---|
| 1 | VPP | ROM_P1 |
| 2 | A12 | A12 |
| 3 | A7 | A7 |
| 4 | A6 | A6 |
| 5 | A5 | A5 |
| 6 | A4 | A4 |
| 7 | A3 | A3 |
| 8 | A2 | A2 |
| 9 | A1 | A1 |
| 10 | A0 | A0 |
| 11 | D0 | D0 |
| 12 | D1 | D1 |
| 13 | D2 | D2 |
| 14 | GND | GND |
| 15 | D3 | D3 |
| 16 | D4 | D4 |
| 17 | D5 | D5 |
| 18 | D6 | D6 |
| 19 | D7 | D7 |
| 20 | /CE | /ROMCS |
| 21 | A10 | A10 |
| 22 | /OE | /RD |
| 23 | A11 | A11 |
| 24 | A9 | A9 |
| 25 | A8 | A8 |
| 26 | A13 | A13 |
| 27 | A14 | ROM_P27 |
| 28 | VCC | VCC |

## JP1 ROM pin 1  1-2: 27C256 (VPP=VCC)  2-3: 28C256 (A14)

| pin | name | net |
|---|---|---|
| 1 | Pin_1 | VCC |
| 2 | Pin_2 | ROM_P1 |
| 3 | Pin_3 | A14 |

## JP2 ROM pin 27  1-2: 27C256 (A14)  2-3: 28C256 (/WE high)

| pin | name | net |
|---|---|---|
| 1 | Pin_1 | A14 |
| 2 | Pin_2 | ROM_P27 |
| 3 | Pin_3 | VCC |

## U3 62256  32K static RAM at 8000h

| pin | name | net |
|---|---|---|
| 1 | A14 | A14 |
| 2 | A12 | A12 |
| 3 | A7 | A7 |
| 4 | A6 | A6 |
| 5 | A5 | A5 |
| 6 | A4 | A4 |
| 7 | A3 | A3 |
| 8 | A2 | A2 |
| 9 | A1 | A1 |
| 10 | A0 | A0 |
| 11 | Q0 | D0 |
| 12 | Q1 | D1 |
| 13 | Q2 | D2 |
| 14 | GND | GND |
| 15 | Q3 | D3 |
| 16 | Q4 | D4 |
| 17 | Q5 | D5 |
| 18 | Q6 | D6 |
| 19 | Q7 | D7 |
| 20 | /CS | /RAMCS |
| 21 | A10 | A10 |
| 22 | /OE | /RD |
| 23 | A11 | A11 |
| 24 | A9 | A9 |
| 25 | A8 | A8 |
| 26 | A13 | A13 |
| 27 | /WE | /WR |
| 28 | VCC | VCC |

## U4 74HC139  memory decoder

| pin | name | net |
|---|---|---|
| 1 | E | /MREQ |
| 2 | A0 | A15 |
| 3 | A1 | GND |
| 4 | O0 | /ROMCS |
| 5 | O1 | /RAMCS |
| 8 | GND | GND |
| 13 | A1 | GND |
| 14 | A0 | GND |
| 15 | E | VCC |
| 16 | VCC | VCC |

## U5 74HC138  I/O decoder

| pin | name | net |
|---|---|---|
| 1 | A0 | A0 |
| 2 | A1 | A1 |
| 3 | A2 | /RD |
| 4 | E1 | /IORQ |
| 5 | E2 | A7 |
| 6 | E3 | /M1 |
| 7 | O7 | STB_FRAME |
| 8 | GND | GND |
| 9 | O6 | STB_DATA |
| 15 | O0 | /KEYRD |
| 16 | VCC | VCC |

## U6 74HC540  key input port 00h

| pin | name | net |
|---|---|---|
| 1 | G1 | /KEYRD |
| 2 | A0 | KEY_UP |
| 3 | A1 | KEY_DOWN |
| 4 | A2 | KEY_LEFT |
| 5 | A3 | KEY_RIGHT |
| 6 | A4 | KEY_FIRE |
| 7 | A5 | VCC |
| 8 | A6 | VCC |
| 9 | A7 | VCC |
| 10 | GND | GND |
| 11 | Y7 | D7 |
| 12 | Y6 | D6 |
| 13 | Y5 | D5 |
| 14 | Y4 | D4 |
| 15 | Y3 | D3 |
| 16 | Y2 | D2 |
| 17 | Y1 | D1 |
| 18 | Y0 | D0 |
| 19 | G2 | /KEYRD |
| 20 | VCC | VCC |

## U7 74HC574  data latch port 02h

| pin | name | net |
|---|---|---|
| 1 | OE | GND |
| 2 | D0 | D0 |
| 3 | D1 | D1 |
| 4 | D2 | D2 |
| 5 | D3 | D3 |
| 6 | D4 | D4 |
| 7 | D5 | D5 |
| 8 | D6 | D6 |
| 9 | D7 | D7 |
| 10 | GND | GND |
| 11 | Cp | STB_DATA |
| 12 | Q7 | MD7 |
| 13 | Q6 | MD6 |
| 14 | Q5 | MD5 |
| 15 | Q4 | MD4 |
| 16 | Q3 | MD3 |
| 17 | Q2 | MD2 |
| 18 | Q1 | MD1 |
| 19 | Q0 | MD0 |
| 20 | VCC | VCC |

## U8 ATmega328P-PU  LED controller: display, 50 Hz interrupt, sound

| pin | name | net |
|---|---|---|
| 1 | /RESET/PC6 | MCU_RST |
| 2 | PD0 | MD0 |
| 3 | PD1 | MD1 |
| 4 | PD2 | STB_DATA |
| 5 | PD3 | STB_FRAME |
| 6 | PD4 | MD4 |
| 7 | VCC | VCC |
| 8 | GND | GND |
| 9 | XTAL1/PB6 | XT1 |
| 10 | XTAL2/PB7 | XT2 |
| 11 | PD5 | MD5 |
| 12 | PD6 | MD6 |
| 13 | PD7 | MD7 |
| 14 | PB0 | COL_OE |
| 15 | PB1 | SPK |
| 16 | PB2 | COL_LATCH |
| 17 | PB3 | MOSI |
| 18 | PB4 | /INT |
| 19 | PB5 | SCK |
| 20 | AVCC | VCC |
| 21 | AREF | AREF |
| 22 | GND | GND |
| 23 | PC0 | ROW_A0 |
| 24 | PC1 | ROW_A1 |
| 25 | PC2 | ROW_A2 |
| 26 | PC3 | ROW_A3 |
| 27 | PC4 | MD2 |
| 28 | PC5 | MD3 |

## J2 ISP  AVR ISP (MISO=PB4)

| pin | name | net |
|---|---|---|
| 1 | Pin_1 | /INT |
| 2 | Pin_2 | VCC |
| 3 | Pin_3 | SCK |
| 4 | Pin_4 | MOSI |
| 5 | Pin_5 | MCU_RST |
| 6 | Pin_6 | GND |

## U9 74HC154  row decoder (600 mil DIP-24)

| pin | name | net |
|---|---|---|
| 1 | S0 | RB0 |
| 2 | S1 | RB1 |
| 3 | S2 | RB2 |
| 4 | S3 | RB3 |
| 5 | S4 | RB4 |
| 6 | S5 | RB5 |
| 7 | S6 | RB6 |
| 8 | S7 | RB7 |
| 9 | S8 | RB8 |
| 10 | S9 | RB9 |
| 11 | S10 | RB10 |
| 12 | GND | GND |
| 13 | S11 | RB11 |
| 14 | S12 | RB12 |
| 15 | S13 | RB13 |
| 16 | S14 | RB14 |
| 17 | S15 | RB15 |
| 18 | E0 | GND |
| 19 | E1 | GND |
| 20 | A3 | ROW_A3 |
| 21 | A2 | ROW_A2 |
| 22 | A1 | ROW_A1 |
| 23 | A0 | ROW_A0 |
| 24 | VCC | VCC |

## U10 74HC595  columns 0-7

| pin | name | net |
|---|---|---|
| 1 | QB | CI1 |
| 2 | QC | CI2 |
| 3 | QD | CI3 |
| 4 | QE | CI4 |
| 5 | QF | CI5 |
| 6 | QG | CI6 |
| 7 | QH | CI7 |
| 8 | GND | GND |
| 9 | QH' | SER2 |
| 10 | /SRCLR | VCC |
| 11 | SRCLK | SCK |
| 12 | RCLK | COL_LATCH |
| 13 | /OE | COL_OE |
| 14 | SER | MOSI |
| 15 | QA | CI0 |
| 16 | VCC | VCC |

## U11 74HC595  columns 8-15

| pin | name | net |
|---|---|---|
| 1 | QB | CI9 |
| 2 | QC | CI10 |
| 3 | QD | CI11 |
| 4 | QE | CI12 |
| 5 | QF | CI13 |
| 6 | QG | CI14 |
| 7 | QH | CI15 |
| 8 | GND | GND |
| 10 | /SRCLR | VCC |
| 11 | SRCLK | SCK |
| 12 | RCLK | COL_LATCH |
| 13 | /OE | COL_OE |
| 14 | SER | SER2 |
| 15 | QA | CI8 |
| 16 | VCC | VCC |

## U12 ULN2803A  

| pin | name | net |
|---|---|---|
| 1 | I1 | CI0 |
| 2 | I2 | CI1 |
| 3 | I3 | CI2 |
| 4 | I4 | CI3 |
| 5 | I5 | CI4 |
| 6 | I6 | CI5 |
| 7 | I7 | CI6 |
| 8 | I8 | CI7 |
| 9 | GND | GND |
| 11 | O8 | CO7 |
| 12 | O7 | CO6 |
| 13 | O6 | CO5 |
| 14 | O5 | CO4 |
| 15 | O4 | CO3 |
| 16 | O3 | CO2 |
| 17 | O2 | CO1 |
| 18 | O1 | CO0 |

## U13 ULN2803A  

| pin | name | net |
|---|---|---|
| 1 | I1 | CI8 |
| 2 | I2 | CI9 |
| 3 | I3 | CI10 |
| 4 | I4 | CI11 |
| 5 | I5 | CI12 |
| 6 | I6 | CI13 |
| 7 | I7 | CI14 |
| 8 | I8 | CI15 |
| 9 | GND | GND |
| 11 | O8 | CO15 |
| 12 | O7 | CO14 |
| 13 | O6 | CO13 |
| 14 | O5 | CO12 |
| 15 | O4 | CO11 |
| 16 | O3 | CO10 |
| 17 | O2 | CO9 |
| 18 | O1 | CO8 |

## J3 UP ext  optional illuminated arcade button: switch 1-2, lamp 3-1

| pin | name | net |
|---|---|---|
| 1 | Pin_1 | KEY_UP |
| 2 | Pin_2 | GND |
| 3 | Pin_3 | VCC |

## J4 DOWN ext  optional illuminated arcade button: switch 1-2, lamp 3-1

| pin | name | net |
|---|---|---|
| 1 | Pin_1 | KEY_DOWN |
| 2 | Pin_2 | GND |
| 3 | Pin_3 | VCC |

## J5 LEFT ext  optional illuminated arcade button: switch 1-2, lamp 3-1

| pin | name | net |
|---|---|---|
| 1 | Pin_1 | KEY_LEFT |
| 2 | Pin_2 | GND |
| 3 | Pin_3 | VCC |

## J6 RIGHT ext  optional illuminated arcade button: switch 1-2, lamp 3-1

| pin | name | net |
|---|---|---|
| 1 | Pin_1 | KEY_RIGHT |
| 2 | Pin_2 | GND |
| 3 | Pin_3 | VCC |

## J7 FIRE ext  optional illuminated arcade button: switch 1-2, lamp 3-1

| pin | name | net |
|---|---|---|
| 1 | Pin_1 | KEY_FIRE |
| 2 | Pin_2 | GND |
| 3 | Pin_3 | VCC |

## J1 9V DC  2.1 mm, centre positive, 7-12 V

| pin | name | net |
|---|---|---|
| 1 | ~ | VRAW |
| 2 | ~ | GND |
| 3 | ~ | GND |

## U14 L7805CV  with clip-on heatsink

| pin | name | net |
|---|---|---|
| 1 | IN | VIN |
| 2 | GND | GND |
| 3 | OUT | VCC |

