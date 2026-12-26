"""Turn Frank D. Cringle's zexdoc.z80 (zmac syntax, org 100h, CP/M) into a PETRO program.
zexdoc runs from RAM at A000h; its console output goes to the PETRO scroll text."""
import re, sys
src = open(sys.argv[1]).read().split('\n')
name = sys.argv[2] if len(sys.argv) > 2 else 'ZEXDOC'
# checksums for the PETRO address (from a run of this port on the emulator that passes the original)
recomputed = {}
if len(sys.argv) > 3:
    for l in open(sys.argv[3]):
        m = re.match(r'^(.*?)\.*\s+ERROR \*+ crc expected:(\w{8}) found:(\w{8})', l.strip())
        if m: recomputed[m.group(1)] = (m.group(2), m.group(3))
for k, l in enumerate(src):
    if 'expected crc' not in l or not re.match(r'^\s*db', l): continue
    for j in range(k + 1, k + 12):
        m = re.match(r"^\s*tmsg\s+'(.*)'", src[j])
        if m: break
    key = m.group(1)
    if key in recomputed:
        old, new = recomputed[key]
        assert ''.join(x[-3:-1] if len(x) == 4 else x[-3:-1] for x in re.findall(r'0[0-9a-f]{2}h', l)).lower() == old, (key, l, old)
        bytes_ = ','.join('0' + new[i:i + 2] + 'h' for i in range(0, 8, 2))
        src[k] = f'\tdb\t{bytes_}\t; PETRO crc (memory operand at A000h); real Z80 at 0103h: {old}'
        recomputed[key] = None

def split_args(s):
    out, cur, depth, q = [], '', 0, None
    for ch in s:
        if q:
            cur += ch
            if ch == q: q = None
            continue
        if ch == "'": q = ch; cur += ch; continue
        if ch == '<': depth += 1
        if ch == '>': depth -= 1
        if ch == ',' and depth == 0: out.append(cur.strip()); cur = ''; continue
        cur += ch
    if cur.strip(): out.append(cur.strip())
    return out
def strip_comment(s):
    q = None
    for i, ch in enumerate(s):
        if q:
            if ch == q: q = None
            continue
        if ch == "'": q = ch; continue
        if ch == ';': return s[:i]
    return s
def fix_strings(s):          # 'text' -> "text" (my assembler wants double quotes for strings)
    return re.sub(r"'([^']{2,})'", lambda m: '"' + m.group(1) + '"', s)

out, uid, skip, in_macro = [], 0, False, False
for raw in src:
    line = strip_comment(raw).rstrip()
    s = line.strip()
    low = s.lower()
    if in_macro:
        if low == 'endm': in_macro = False
        continue
    if re.match(r'^\w+:\s*macro\b', low): in_macro = True; continue
    if low.startswith('.title') or low in ('aseg',) or low.startswith('org') or low == 'end': continue
    m = re.match(r'^if\s+(\d+)$', low)
    if m: skip = (m.group(1) == '0'); continue
    if low == 'endif': skip = False; continue
    if skip or not s: continue
    # column-0 label without colon
    if line and not line[0].isspace() and ':' not in line.split()[0] and not re.match(r'^\w+\s+equ\b', low):
        w = line.split(None, 1); line = w[0] + ':\t' + (w[1] if len(w) > 1 else ''); s = line.strip(); low = s.lower()
    m = re.match(r'^(\w+:)?\s*tstr\s+(.*)$', s, re.I)
    if m:
        a = split_args(m.group(2)); assert len(a) == 10, a
        insn = a[0].strip('<>'); lab = f'zt_{uid}'; uid += 1
        out += [f'{lab}:\tdb\t{insn}', f'\tds\t{lab}+4-$,0', f'\tdw\t{",".join(a[1:7])}', f'\tdb\t{a[7]}', f'\tdb\t{a[8]}', f'\tdw\t{a[9]}']
        continue
    m = re.match(r'^(\w+:)?\s*tmsg\s+(.*)$', s, re.I)
    if m:
        lab = f'zt_{uid}'; uid += 1
        out += [(m.group(1) or '') , f'{lab}:\tdb\t{fix_strings(m.group(2))}', f"\tds\t{lab}+30-$,'.'", "\tdb\t'$'"]
        continue
    # patches for the PETRO
    if re.match(r'^start:\s*ld\s+hl,\(6\)', low): line = 'start:\tld\thl,0FF00h\t; PETRO: stack at the top of RAM'
    if re.match(r'^jp\s+0$', low): line = '\tjp\tzx_done\t; PETRO: show the summary'
    if re.match(r'^call\s+5$', low): line = '\tcall\tzx_con\t; PETRO: console = scroll text'
    if 'PETRO crc' in raw: line += '\t;' + raw.split(';', 1)[1]
    out.append(fix_strings(line))

# rename every zexdoc label to z_name (no clashes with the firmware)
labels = set()
for l in out:
    m = re.match(r'^\s*([A-Za-z_]\w*):', l)
    if m and not m.group(1).startswith('zt_'): labels.add(m.group(1))
def rename(l):
    parts = re.split(r'("[^"]*"|\'[^\']\')', l)
    return ''.join(p if p.startswith(('"', "'")) else re.sub(r'\b(' + '|'.join(sorted(labels, key=len, reverse=True)) + r')\b', r'z_\1', p) for p in parts)
out = [rename(l) for l in out if l.strip()]

left = [k for k, v in recomputed.items() if v]
assert not left, left
NOTE = ''
if len(sys.argv) > 3:
    NOTE = '''
;  Note: 39 tests use the original checksums of
;  a real Z80.  For the 28 tests with a memory
;  operand the checksum depends on its address
;  (0103h on CP/M, A000h here); those were
;  recomputed with the PETRO emulator, which
;  passes all 67 original ZEXDOC tests.'''
HEAD = f'''; ==========================================
;  Z80 TEST - {name} for the PETRO board
;  Tests the Z80 instructions against checksums
;  measured on a real Z80.  Each led in rows
;  11-15 is one test: dim = running,
;  bright = OK, very dim = ERROR.
;  On a real 4 MHz PETRO this takes about 3.5
;  hours; in the emulator use TURBO.
;
;  {name} Copyright (C) 1994 Frank D. Cringle,
;  GNU General Public License v2 (or later).
;  Ported to the PETRO: copied from the EPROM
;  to RAM at A000h, output to the scroll text.{NOTE}
; ==========================================

  clear
  scroll "Z80 TEST - {name} BY FRANK D. CRINGLE"
asm         LD HL,zx_rom            ; copy the exerciser to RAM
asm         LD DE,0A000h
asm         LD BC,zx_end-zx_rom
asm         LDIR
asm         LD SP,0FF00h
asm         LD A,90                 ; first test: running
asm         LD B,0
asm         LD C,11
asm         CALL fw_led
asm         JP z_start

; ---------------------------------------- console: zexdoc prints here
asm zx_con: LD A,C                  ; C = 2: character in E, C = 9: string at DE
asm         CP 2
asm         JR NZ,zx_str
asm         LD A,E
asm         JR zx_put
asm zx_str: EX DE,HL
asm zx_sl:  LD A,(HL)
asm         CP '$'
asm         RET Z
asm         PUSH HL
asm         CALL zx_put
asm         POP HL
asm         INC HL
asm         JR zx_sl
asm zx_put: CP 13
asm         RET Z
asm         CP 10
asm         JP NZ,fw_sput           ; collect the line in the text buffer
asm         LD HL,TBUF              ; end of line: OK, ERROR or just text?
asm         LD B,0
asm zx_c1:  LD A,(HL)
asm         OR A
asm         JR Z,zx_c3
asm         CP 'E'                  ; "ER" of ERROR (the line is cut at 38 characters)
asm         JR NZ,zx_c2
asm         INC HL
asm         LD A,(HL)
asm         DEC HL
asm         CP 'R'
asm         JR NZ,zx_c2
asm         SET 0,B
asm zx_c2:  LD A,(HL)
asm         CP 'O'
asm         JR NZ,zx_c2b
asm         INC HL
asm         LD A,(HL)
asm         DEC HL
asm         CP 'K'
asm         JR NZ,zx_c2b
asm         SET 1,B
asm zx_c2b: INC HL
asm         JR zx_c1
asm zx_c3:  LD A,B
asm         OR A
asm         JR Z,zx_show            ; plain text line
asm         LD D,255                ; OK: bright
asm         BIT 0,B
asm         JR Z,zx_c4
asm         LD D,12                 ; ERROR: very dim
asm         LD A,(ZX_ERR)
asm         INC A
asm         LD (ZX_ERR),A
asm zx_c4:  LD A,(ZX_NUM)
asm         CALL zx_led
asm         LD A,(ZX_NUM)
asm         INC A
asm         LD (ZX_NUM),A
asm         LD D,90                 ; next test: running
asm         CALL zx_led
asm zx_show: LD HL,TBUF
asm         XOR A
asm         CALL fw_scroll
asm         JP fw_sclr
asm zx_led: LD C,A                  ; led for test A, brightness D
asm         AND 15
asm         LD B,A
asm         LD A,C
asm         SRL A
asm         SRL A
asm         SRL A
asm         SRL A
asm         ADD A,11
asm         LD C,A
asm         LD A,D
asm         JP fw_led

; ---------------------------------------- the end: summary forever
asm zx_done: CALL fw_sclr
asm         LD A,(ZX_NUM)
asm         LD D,0
asm         CALL zx_led             ; no 'running' led after the last test
asm zx_d1:  CALL fw_sclr
asm         LD HL,zx_m1
asm         CALL fw_scat
asm         LD A,(ZX_NUM)
asm         CALL fw_snum
asm         LD HL,zx_m2
asm         CALL fw_scat
asm         LD A,(ZX_ERR)
asm         OR A
asm         JR Z,zx_d2
asm         CALL fw_snum
asm         LD HL,zx_m3
asm         CALL fw_scat
asm         JR zx_d3
asm zx_d2:  LD HL,zx_m4
asm         CALL fw_scat
asm zx_d3:  LD HL,TBUF
asm         XOR A
asm         CALL fw_scroll
asm         JR zx_d1
asm zx_m1:  DB "{name}: ",0
asm zx_m2:  DB " TESTS, ",0
asm zx_m3:  DB " ERRORS",0
asm zx_m4:  DB "ALL OK",0
asm ZX_NUM  EQU 8180h
asm ZX_ERR  EQU 8181h

; ---------------------------------------- the exerciser itself (runs at A000h)
asm zx_rom:
asm         PHASE 0A000h
'''
body = '\n'.join('asm ' + l for l in out)
print(HEAD + body + '\nasm         DEPHASE\nasm zx_end:\n')
