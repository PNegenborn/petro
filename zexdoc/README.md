# ZEXDOC on the PETRO

`port.py` turns Frank D. Cringle's `zexdoc.z80` (GPL v2, https://github.com/agn453/ZEXALL)
into a PETRO program (the example "Z80 test (ZEXDOC)" in the dev station):

    python3 port.py zexdoc.z80 ZEXDOC petro_run.txt > zexdoc.petro

- zexdoc is copied from the EPROM to RAM at A000h and runs there (it modifies itself)
- its console output goes to the scroll text, rows 11-15 show one led per test
- three patches only: stack at FF00h, console routine, summary at the end;
  otherwise the code is byte for byte the original, relocated
- 39 tests keep the checksums measured on a real Z80. For the 28 tests with a memory
  operand the checksum depends on the operand's address (0103h under CP/M, A000h here);
  those were recomputed with the PETRO emulator, which passes all 67 original ZEXDOC tests
  (and 66 of 67 ZEXALL tests; the one miss is BIT n,(HL), whose undocumented flag bits come from
  the internal MEMPTR register)
- real 4 MHz PETRO: about 3.8 hours. Emulator: 95 s in node, ~2 min with TURBO in the browser
