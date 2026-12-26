/* PETRO - EPROM firmware (Z80 assembly source)
 * The macro compiler appends the user program (label user_main) after this source,
 * and the whole thing is assembled into one 27C256 EPROM image.
 */
(function (G) {
  'use strict';

  // 5x7 font, ASCII 32..95, 5 columns per character, bit 0 = top row
  const FONT = [
    0x00,0x00,0x00,0x00,0x00, 0x00,0x00,0x5F,0x00,0x00, 0x00,0x07,0x00,0x07,0x00, 0x14,0x7F,0x14,0x7F,0x14,
    0x24,0x2A,0x7F,0x2A,0x12, 0x23,0x13,0x08,0x64,0x62, 0x36,0x49,0x55,0x22,0x50, 0x00,0x05,0x03,0x00,0x00,
    0x00,0x1C,0x22,0x41,0x00, 0x00,0x41,0x22,0x1C,0x00, 0x08,0x2A,0x1C,0x2A,0x08, 0x08,0x08,0x3E,0x08,0x08,
    0x00,0x50,0x30,0x00,0x00, 0x08,0x08,0x08,0x08,0x08, 0x00,0x60,0x60,0x00,0x00, 0x20,0x10,0x08,0x04,0x02,
    0x3E,0x51,0x49,0x45,0x3E, 0x00,0x42,0x7F,0x40,0x00, 0x42,0x61,0x51,0x49,0x46, 0x21,0x41,0x45,0x4B,0x31,
    0x18,0x14,0x12,0x7F,0x10, 0x27,0x45,0x45,0x45,0x39, 0x3C,0x4A,0x49,0x49,0x30, 0x01,0x71,0x09,0x05,0x03,
    0x36,0x49,0x49,0x49,0x36, 0x06,0x49,0x49,0x29,0x1E, 0x00,0x36,0x36,0x00,0x00, 0x00,0x56,0x36,0x00,0x00,
    0x00,0x08,0x14,0x22,0x41, 0x14,0x14,0x14,0x14,0x14, 0x41,0x22,0x14,0x08,0x00, 0x02,0x01,0x51,0x09,0x06,
    0x32,0x49,0x79,0x41,0x3E, 0x7E,0x11,0x11,0x11,0x7E, 0x7F,0x49,0x49,0x49,0x36, 0x3E,0x41,0x41,0x41,0x22,
    0x7F,0x41,0x41,0x22,0x1C, 0x7F,0x49,0x49,0x49,0x41, 0x7F,0x09,0x09,0x01,0x01, 0x3E,0x41,0x41,0x51,0x32,
    0x7F,0x08,0x08,0x08,0x7F, 0x00,0x41,0x7F,0x41,0x00, 0x20,0x40,0x41,0x3F,0x01, 0x7F,0x08,0x14,0x22,0x41,
    0x7F,0x40,0x40,0x40,0x40, 0x7F,0x02,0x04,0x02,0x7F, 0x7F,0x04,0x08,0x10,0x7F, 0x3E,0x41,0x41,0x41,0x3E,
    0x7F,0x09,0x09,0x09,0x06, 0x3E,0x41,0x51,0x21,0x5E, 0x7F,0x09,0x19,0x29,0x46, 0x46,0x49,0x49,0x49,0x31,
    0x01,0x01,0x7F,0x01,0x01, 0x3F,0x40,0x40,0x40,0x3F, 0x1F,0x20,0x40,0x20,0x1F, 0x7F,0x20,0x18,0x20,0x7F,
    0x63,0x14,0x08,0x14,0x63, 0x03,0x04,0x78,0x04,0x03, 0x61,0x51,0x49,0x45,0x43, 0x00,0x00,0x7F,0x41,0x41,
    0x02,0x04,0x08,0x10,0x20, 0x41,0x41,0x7F,0x00,0x00, 0x04,0x02,0x01,0x02,0x04, 0x40,0x40,0x40,0x40,0x40
  ];

  function fontAsm() {
    const out = [];
    for (let c = 0; c < 64; c++) {
      const b = FONT.slice(c * 5, c * 5 + 5).map(v => '0' + v.toString(16).toUpperCase().padStart(2, '0') + 'h');
      const ch = String.fromCharCode(32 + c);
      out.push('        DB ' + b.join(',') + '   ; ' + (ch === ' ' ? 'space' : ch));
    }
    return out.join('\n');
  }

  const SRC = String.raw`
; ==================================================================
;  PETRO 16x16 LED GAME BOARD  -  EPROM FIRMWARE v1.1
;  Z80 @ 4 MHz, 50 Hz interrupt (IM 1)
;
;  Memory map                     I/O map (74HC138, A7 = 0)
;  0000-7FFF  27C256 EPROM        IN  00h  keys: b0 UP b1 DOWN
;  8000-80FF  LED brightness RAM           b2 LEFT b3 RIGHT b4 FIRE
;             (y*16+x, 0..255)    OUT 02h  byte to the LED controller
;  8100-82FF  firmware variables  OUT 03h  start of a new frame
;  8300-83FF  picture buffer (store / turn / tile)
;  8400-9EFF  program variables
;  A000       top of stack        rows 0-14 red, row 15 green
;
;  Every 50 Hz interrupt the firmware sends the 256 LED bytes plus
;  one tone byte to the ATmega328 LED controller, which does the
;  multiplexing, the PWM and the sound, and raises /INT again.
;  Tone: f = 31250 / (256 - n) Hz, n = 0 is silence.
; ==================================================================

FB       EQU 8000h
FRAMES   EQU 8100h
TONELEN  EQU 8101h
SEED     EQU 8102h      ; word
ARMED    EQU 8104h
KMASK    EQU 8105h
SPTR     EQU 8106h      ; word
SCOLS    EQU 8108h
SPOS     EQU 8109h
EMODE    EQU 810Ah
ELVL     EQU 810Bh
EPASS    EQU 810Ch
ER       EQU 810Dh
RX0      EQU 810Eh
RX1      EQU 810Fh
RY0      EQU 8110h
RY1      EQU 8111h
BX       EQU 8113h
BY       EQU 8114h
TLEN     EQU 8115h
SSPEED   EQU 8116h
TBUF     EQU 8120h      ; text buffer, 39 bytes
TANG     EQU 8150h      ; rotozoom work variables
TZOOM    EQU 8151h
TMODE    EQU 8152h
TY       EQU 8153h
TDU      EQU 8154h      ; word
TDV      EQU 8156h      ; word
TRU      EQU 8158h      ; word
TRV      EQU 815Ah      ; word
TA       EQU 815Ch      ; word
TB       EQU 815Eh      ; word
TCOOL    EQU 8160h
PIC      EQU 8300h      ; picture buffer for store / turn / tile
PICHI    EQU 83h
STACKTOP EQU 0A000h
TONEVAL  EQU 8117h
KEYS     EQU 00h
LEDDATA  EQU 02h
LEDFRAME EQU 03h

; ------------------------------------------------------------ reset
        ORG 0000h
        DI
        LD SP,STACKTOP
        JP fw_init

; ------------------------------------------------------------ 50 Hz interrupt
        ORG 0038h
        JP fw_isr

        ORG 0066h
        RETN                    ; NMI: ignored

; ------------------------------------------------------------ init
fw_init:
        LD HL,8000h             ; clear RAM 8000-9FFF
        LD DE,8001h
        LD BC,1FFFh
        LD (HL),0
        LDIR
        LD HL,0ACE1h
        LD (SEED),HL
        LD A,2
        LD (SSPEED),A
        IM 1
        EI
        CALL user_main
fw_stop: HALT                   ; program ended
        JR fw_stop

; ------------------------------------------------------------ interrupt: send frame
fw_isr: PUSH AF
        PUSH BC
        PUSH HL
        LD A,(FRAMES)
        INC A
        LD (FRAMES),A
        OUT (LEDFRAME),A        ; new frame
        LD HL,FB
        LD B,0
isr_2:  LD A,(HL)               ; 35 T-states per byte = 8.75 us,
        OUT (LEDDATA),A         ; plenty of time for the ATmega
        INC L
        DJNZ isr_2
        LD A,(TONEVAL)
        OUT (LEDDATA),A         ; byte 256: tone
        LD A,(TONELEN)          ; tone timer
        OR A
        JR Z,isr_1
        DEC A
        LD (TONELEN),A
        JR NZ,isr_1
        LD (TONEVAL),A          ; A = 0: silence from the next frame
isr_1:  POP HL
        POP BC
        POP AF
        EI
        RETI

; ------------------------------------------------------------ wait B frames
fw_wait: HALT
        DJNZ fw_wait
        RET

; HALT one frame and stir the random generator
fw_tick: HALT
        XOR A
        JP fw_rnd

; ------------------------------------------------------------ led B=x C=y A=value
fw_led: PUSH HL
        PUSH AF
        LD A,B
        CP 16
        JR NC,led_x
        LD A,C
        CP 16
        JR NC,led_x
        ADD A,A
        ADD A,A
        ADD A,A
        ADD A,A
        OR B
        LD L,A
        LD H,80h
        POP AF
        LD (HL),A
        POP HL
        RET
led_x:  POP AF
        POP HL
        RET

; ------------------------------------------------------------ getled B=x C=y -> A
fw_getled:
        LD A,B
        CP 16
        JR NC,gl_0
        LD A,C
        CP 16
        JR NC,gl_0
        ADD A,A
        ADD A,A
        ADD A,A
        ADD A,A
        OR B
        PUSH HL
        LD L,A
        LD H,80h
        LD A,(HL)
        POP HL
        RET
gl_0:   XOR A
        RET

; ------------------------------------------------------------ clear / fill A
fw_clear:
        XOR A
fw_fill:
        LD HL,FB
        LD B,0
fill_1: LD (HL),A
        INC L
        DJNZ fill_1
        RET

; ------------------------------------------------------------ decay: all leds -= A
fw_decay:
        LD C,A
        LD HL,FB
        LD B,0
dec_1:  LD A,(HL)
        SUB C
        JR NC,dec_2
        XOR A
dec_2:  LD (HL),A
        INC L
        DJNZ dec_1
        RET

; ------------------------------------------------------------ rnd: A=n -> A in 0..n-1
; 16-bit xorshift, scaled with a shift-and-add multiply
fw_rnd: LD C,A
        LD HL,(SEED)
        LD A,H
        RRA
        LD A,L
        RRA
        XOR H
        LD H,A
        LD A,L
        RRA
        LD A,H
        RRA
        XOR L
        LD L,A
        XOR H
        LD H,A
        LD (SEED),HL
        LD A,C
        OR A
        LD A,H
        RET Z
        LD E,H
        LD D,0
        LD HL,0
        LD B,8
rnd_m:  ADD HL,HL
        SLA C
        JR NC,rnd_s
        ADD HL,DE
rnd_s:  DJNZ rnd_m
        LD A,H
        RET

; ------------------------------------------------------------ arithmetic
fw_mul:                         ; A = A * B (low byte)
        LD C,A
        XOR A
        LD D,8
mul_1:  ADD A,A
        SLA B
        JR NC,mul_2
        ADD A,C
mul_2:  DEC D
        JR NZ,mul_1
        RET

fw_div:                         ; A = A / B, C = A mod B
        LD C,A
        LD A,B
        OR A
        JR NZ,div_go
        LD A,255
        RET
div_go: LD E,C
        LD C,0
        LD D,8
div_1:  SLA E
        RL C
        JR C,div_s
        LD A,C
        CP B
        JR C,div_2
div_s:  LD A,C
        SUB B
        LD C,A
        INC E
div_2:  DEC D
        JR NZ,div_1
        LD A,E
        RET

fw_shl: INC B                   ; A = A << B
        DEC B
        RET Z
shl_1:  ADD A,A
        DJNZ shl_1
        RET

fw_shr: INC B                   ; A = A >> B
        DEC B
        RET Z
shr_1:  SRL A
        DJNZ shr_1
        RET

; ------------------------------------------------------------ keys
fw_key:                         ; A = mask -> A = 1 if pressed
        LD C,A
        IN A,(KEYS)
        AND C
        RET Z
        LD A,1
        RET

fw_waitkey:                     ; A = mask (0 = any key)
        OR A
        JR NZ,wk_0
        LD A,1Fh
wk_0:   LD (KMASK),A
wk_1:   CALL fw_tick            ; first wait for release
        LD A,(KMASK)
        LD C,A
        IN A,(KEYS)
        AND C
        JR NZ,wk_1
wk_2:   CALL fw_tick            ; then for a press
        LD A,(KMASK)
        LD C,A
        IN A,(KEYS)
        AND C
        JR Z,wk_2
        RET

; ------------------------------------------------------------ sound
fw_beep:                        ; A = pitch, B = length in frames (0 = endless)
        LD (TONEVAL),A
        LD A,B
        LD (TONELEN),A
        RET

; ------------------------------------------------------------ scrolling text
; HL = zero terminated string, A = key mask (0 = scroll once)
; with a mask the text repeats until one of those keys is pressed
fw_scroll:
        LD (SPTR),HL
        LD (KMASK),A
        XOR A
        LD (ARMED),A
        LD B,0
sc_len: LD A,(HL)
        OR A
        JR Z,sc_l2
        INC HL
        INC B
        LD A,B
        CP 38
        JR C,sc_len
sc_l2:  LD A,B                  ; columns = chars * 6
        ADD A,A
        ADD A,B
        ADD A,A
        LD (SCOLS),A
sc_rep: XOR A
        LD (SPOS),A
sc_step:
        CALL sc_draw
        LD A,(SSPEED)
        LD B,A
sc_w:   PUSH BC
        CALL fw_tick
        POP BC
        DJNZ sc_w
        LD A,(KMASK)
        OR A
        JR Z,sc_nk
        LD C,A
        IN A,(KEYS)
        AND C
        JR NZ,sc_pr
        LD A,1
        LD (ARMED),A
        JR sc_nk
sc_pr:  LD A,(ARMED)
        OR A
        JR NZ,sc_hit
sc_nk:  LD A,(SPOS)
        INC A
        LD (SPOS),A
        LD C,A
        LD A,(SCOLS)
        ADD A,16
        CP C
        JR NC,sc_step
        LD A,(KMASK)
        OR A
        JR NZ,sc_rep
        RET
sc_hit: CALL sc_blank
        LD A,1
        RET

sc_draw:                        ; draw 16 text columns into rows 4..10
        LD B,0
sd_1:   LD A,(SPOS)
        ADD A,B
        SUB 16
        JR C,sd_blank
        LD C,A
        LD A,(SCOLS)
        LD E,A
        LD A,C
        CP E
        JR NC,sd_blank
        CALL sc_col
        JR sd_put
sd_blank:
        XOR A
sd_put: LD C,A
        LD A,B
        OR 40h                  ; row 4
        LD L,A
        LD H,80h
        LD D,7
sd_2:   SRL C
        LD A,0
        JR NC,sd_3
        LD A,255
sd_3:   LD (HL),A
        LD A,L
        ADD A,16
        LD L,A
        DEC D
        JR NZ,sd_2
        INC B
        LD A,B
        CP 16
        JR C,sd_1
        RET

sc_col:                         ; A = text column -> A = 7 pixel bits
        LD C,0
scc_1:  CP 6
        JR C,scc_2
        SUB 6
        INC C
        JR scc_1
scc_2:  CP 5
        JR NC,scc_sp
        LD E,A
        LD HL,(SPTR)
        LD A,L
        ADD A,C
        LD L,A
        JR NC,scc_3
        INC H
scc_3:  LD A,(HL)
        SUB 32
        JR C,scc_sp
        CP 64
        JR NC,scc_sp
        LD L,A
        LD H,0
        LD D,H
        PUSH DE
        LD E,L
        LD D,H
        ADD HL,HL
        ADD HL,HL
        ADD HL,DE
        POP DE
        ADD HL,DE
        LD DE,FONT
        ADD HL,DE
        LD A,(HL)
        RET
scc_sp: XOR A
        RET

sc_blank:
        LD HL,8040h
        LD B,112
        XOR A
sb_1:   LD (HL),A
        INC L
        DJNZ sb_1
        RET

; ------------------------------------------------------------ text buffer
fw_sclr:
        XOR A
        LD (TLEN),A
        LD (TBUF),A
        RET

fw_scat:                        ; append string HL
        LD A,(HL)
        OR A
        RET Z
        CALL fw_sput
        INC HL
        JR fw_scat

fw_sput:                        ; append character A
        PUSH HL
        LD C,A
        LD A,(TLEN)
        CP 38
        JR NC,sp_x
        LD E,A
        INC A
        LD (TLEN),A
        LD D,0
        LD HL,TBUF
        ADD HL,DE
        LD (HL),C
        INC HL
        LD (HL),0
sp_x:   POP HL
        RET

fw_snum:                        ; append A as decimal
        LD E,0
        LD B,100
        CALL sn_d
        LD B,10
        CALL sn_d
        ADD A,'0'
        JP fw_sput
sn_d:   LD C,0
sn_1:   CP B
        JR C,sn_2
        SUB B
        INC C
        JR sn_1
sn_2:   LD D,A
        LD A,C
        OR E
        JR Z,sn_3
        LD E,1
        LD A,C
        ADD A,'0'
        PUSH DE
        CALL fw_sput
        POP DE
sn_3:   LD A,D
        RET

; ------------------------------------------------------------ effects
fw_boxout:
        XOR A
        JR box_go
fw_boxin:
        LD A,1
box_go: LD (EMODE),A
        LD A,0FFh
        LD (ELVL),A
        LD A,4
        LD (EPASS),A
box_p:  LD A,(ELVL)             ; 63, 127, 191, 255
        ADD A,64
        LD (ELVL),A
        XOR A
        LD (ER),A
box_s:  LD A,48
        CALL fw_decay
        LD A,(ER)
        LD C,A
        LD A,(EMODE)
        OR A
        LD A,C
        JR Z,box_r
        LD A,7
        SUB C
box_r:  CALL fw_ring
        LD B,2
        CALL fw_wait
        LD A,(ER)
        INC A
        LD (ER),A
        CP 8
        JR C,box_s
        LD A,(EPASS)
        DEC A
        LD (EPASS),A
        JR NZ,box_p
        LD B,8
box_f:  PUSH BC
        LD A,40
        CALL fw_decay
        LD B,2
        CALL fw_wait
        POP BC
        DJNZ box_f
        RET

fw_ring:                        ; square ring A (0 = centre 2x2 .. 7 = edge)
        LD C,A
        LD A,7
        SUB C
        LD (RX0),A
        LD (RY0),A
        LD A,8
        ADD A,C
        LD (RX1),A
        LD (RY1),A
        ; fall through

fw_rect:                        ; outline RX0..RX1 x RY0..RY1 at level ELVL
        LD A,(RX0)
        LD B,A
rc_1:   LD A,(RY0)
        LD C,A
        LD A,(ELVL)
        CALL fw_led
        LD A,(RY1)
        LD C,A
        LD A,(ELVL)
        CALL fw_led
        LD A,(RX1)
        CP B
        JR Z,rc_2
        INC B
        JR rc_1
rc_2:   LD A,(RY0)
        LD C,A
rc_3:   LD A,(RX0)
        LD B,A
        LD A,(ELVL)
        CALL fw_led
        LD A,(RX1)
        LD B,A
        LD A,(ELVL)
        CALL fw_led
        LD A,(RY1)
        CP C
        RET Z
        INC C
        JR rc_3

fw_burst:                       ; explosion at B=x C=y
        LD A,B
        LD (BX),A
        LD A,C
        LD (BY),A
        LD A,1
        LD (ER),A
        LD A,255
        LD (ELVL),A
bu_1:   LD A,90
        CALL fw_decay
        LD A,(ER)
        LD C,A
        LD A,(BX)
        SUB C
        LD (RX0),A
        LD A,(BX)
        ADD A,C
        LD (RX1),A
        LD A,(BY)
        SUB C
        LD (RY0),A
        LD A,(BY)
        ADD A,C
        LD (RY1),A
        CALL fw_rect
        LD B,2
        CALL fw_wait
        LD A,(ELVL)
        SUB 60
        LD (ELVL),A
        LD A,(ER)
        INC A
        LD (ER),A
        CP 4
        JR C,bu_1
        RET

; ------------------------------------------------------------ sine
fw_sin:                         ; A = angle 0..255 -> A = 128 + 127 sin, 1..255
        LD L,A
        LD H,SINHI
        LD A,(HL)
        ADD A,128
        RET

; ------------------------------------------------------------ shift the screen
fw_shift:                       ; A = 1 up, 2 down, 4 left, 8 right
        BIT 0,A
        JR NZ,sh_up
        BIT 1,A
        JR NZ,sh_dn
        BIT 2,A
        JR NZ,sh_lf
        BIT 3,A
        RET Z
        LD HL,FB+14             ; right
        LD C,16
shr_r:  PUSH HL
        LD D,H
        LD E,L
        INC E
        PUSH BC
        LD BC,15
        LDDR
        POP BC
        POP HL
        LD A,L
        SUB 14
        LD E,A
        LD D,H
        XOR A
        LD (DE),A
        LD A,L
        ADD A,16
        LD L,A
        DEC C
        JR NZ,shr_r
        RET
sh_lf:  LD HL,FB+1
        LD C,16
shl_r:  PUSH HL
        LD D,H
        LD E,L
        DEC E
        PUSH BC
        LD BC,15
        LDIR
        POP BC
        POP HL
        LD A,L
        ADD A,14
        LD E,A
        LD D,H
        XOR A
        LD (DE),A
        LD A,L
        ADD A,16
        LD L,A
        DEC C
        JR NZ,shl_r
        RET
sh_up:  LD HL,FB+16
        LD DE,FB
        LD BC,240
        LDIR
        LD HL,FB+240
        JR sh_clr
sh_dn:  LD HL,FB+239
        LD DE,FB+255
        LD BC,240
        LDDR
        LD HL,FB
sh_clr: LD B,16
        XOR A
shc_1:  LD (HL),A
        INC L
        DJNZ shc_1
        RET

; ------------------------------------------------------------ flames
fw_fire:                        ; one step: every red led = average of the leds below - A
        LD (TCOOL),A
        LD C,0
ff1:    LD A,C
        ADD A,16
        LD B,A                  ; B = index of the led below
        LD D,80h
        LD E,B
        LD A,(DE)
        LD L,A
        LD H,0
        ADD HL,HL               ; 2 x below
        LD A,B
        AND 0F0h
        LD E,A
        LD A,B
        DEC A
        AND 0Fh
        OR E
        LD E,A
        LD A,(DE)               ; below left
        ADD A,L
        LD L,A
        JR NC,ff2
        INC H
ff2:    LD A,B
        AND 0F0h
        LD E,A
        LD A,B
        INC A
        AND 0Fh
        OR E
        LD E,A
        LD A,(DE)               ; below right
        ADD A,L
        LD L,A
        JR NC,ff3
        INC H
ff3:    SRL H
        RR L
        SRL H
        RR L
        LD A,(TCOOL)
        LD E,A
        LD A,L
        SUB E
        JR NC,ff4
        XOR A
ff4:    LD E,C
        LD (DE),A
        INC C
        LD A,C
        CP 240
        JR C,ff1
        RET

; ------------------------------------------------------------ picture buffer
fw_store:                       ; copy the screen into the picture buffer
        LD HL,FB
        LD DE,PIC
        LD BC,256
        LDIR
        RET

; ------------------------------------------------------------ rotozoom
; A = angle (0..255 = full turn), B = size (64 = 1:1, 128 = twice as big)
; C = 0: draw the picture, transparent where it is 0
; C = 1: repeat the picture as an endless pattern (tiles)
fw_turn:
        LD (TANG),A
        LD A,C
        LD (TMODE),A
        LD A,B
        CP 8
        JR NC,tz1
        LD A,8
tz1:    LD (TZOOM),A
        LD A,(TANG)
        LD L,A
        LD H,SINHI
        LD A,(HL)
        CALL tscale
        LD (TDV),HL
        LD A,(TANG)
        ADD A,64
        LD L,A
        LD H,SINHI
        LD A,(HL)
        CALL tscale
        LD (TDU),HL
        LD HL,(TDU)
        CALL t75
        LD (TA),HL
        LD HL,(TDV)
        CALL t75
        LD (TB),HL
        LD HL,0800h             ; u0 = 8 - 7.5 du + 7.5 dv
        LD DE,(TA)
        OR A
        SBC HL,DE
        LD DE,(TB)
        ADD HL,DE
        LD (TRU),HL
        LD HL,0800h             ; v0 = 8 - 7.5 dv - 7.5 du
        LD DE,(TB)
        OR A
        SBC HL,DE
        LD DE,(TA)
        OR A
        SBC HL,DE
        LD (TRV),HL
        LD HL,FB
        EXX
        LD A,16
        LD (TY),A
trow:   LD HL,(TRU)             ; HL = u, DE = v (8.8 fixed point)
        LD DE,(TRV)
        EXX
        LD B,16                 ; alternate set: B = x count, HL = screen
        EXX
tpix:   LD A,(TMODE)
        OR A
        JR Z,ttrans
        LD A,D                  ; tiles: wrap around
        AND 15
        ADD A,A
        ADD A,A
        ADD A,A
        ADD A,A
        LD C,A
        LD A,H
        AND 15
        OR C
        LD C,A
        LD B,PICHI
        LD A,(BC)
        EXX
        LD (HL),A
        JR tnext
ttrans: LD A,H                  ; picture: only inside, only lit pixels
        CP 16
        JR NC,tskip
        LD A,D
        CP 16
        JR NC,tskip
        ADD A,A
        ADD A,A
        ADD A,A
        ADD A,A
        OR H
        LD C,A
        LD B,PICHI
        LD A,(BC)
        OR A
        JR Z,tskip
        EXX
        LD (HL),A
        JR tnext
tskip:  EXX
tnext:  INC L
        DEC B
        EXX
        JR Z,trowe
        LD BC,(TDU)             ; u += du, v += dv
        ADD HL,BC
        EX DE,HL
        LD BC,(TDV)
        ADD HL,BC
        EX DE,HL
        JR tpix
trowe:  LD HL,(TRU)             ; next row: u -= dv, v += du
        LD DE,(TDV)
        OR A
        SBC HL,DE
        LD (TRU),HL
        LD HL,(TRV)
        LD DE,(TDU)
        ADD HL,DE
        LD (TRV),HL
        LD A,(TY)
        DEC A
        LD (TY),A
        JR NZ,trow
        RET

tscale:                         ; HL = signed A * 128 / zoom
        LD E,0
        OR A
        JP P,ts1
        NEG
        INC E
ts1:    LD H,0
        LD L,A
        ADD HL,HL
        ADD HL,HL
        ADD HL,HL
        ADD HL,HL
        ADD HL,HL
        ADD HL,HL
        ADD HL,HL
        LD A,(TZOOM)
        LD C,A
        PUSH DE
        CALL div16
        POP DE
        LD A,E
        OR A
        RET Z
        XOR A                   ; negate HL
        SUB L
        LD L,A
        SBC A,A
        SUB H
        LD H,A
        RET

div16:                          ; HL = HL / C, A = remainder
        XOR A
        LD B,16
dv16_1: ADD HL,HL
        RLA
        JR C,dv16_s
        CP C
        JR C,dv16_n
dv16_s: SUB C
        INC L
dv16_n: DJNZ dv16_1
        RET

t75:                            ; HL = HL * 7.5 (signed)
        LD D,H
        LD E,L
        ADD HL,HL
        ADD HL,HL
        ADD HL,HL
        ADD HL,HL
        OR A
        SBC HL,DE
        SRA H
        RR L
        RET

; ------------------------------------------------------------ 5x7 font (ASCII 32-95)
FONT:
@@FONT@@

; ------------------------------------------------------------ sine table (signed, 256 steps)
        ORG ($ + 255) & 0FF00h
SINTAB:
@@SIN@@
SINHI   EQU SINTAB >> 8

; ================================================================== user program
`;

  function sinAsm() {
    const out = [];
    for (let i = 0; i < 256; i += 16) {
      const row = [];
      for (let k = i; k < i + 16; k++) row.push(Math.round(127 * Math.sin(2 * Math.PI * k / 256)) & 255);
      out.push('        DB ' + row.join(','));
    }
    return out.join('\n');
  }
  const api = { source: () => SRC.replace('@@FONT@@', fontAsm()).replace('@@SIN@@', sinAsm()), FONT };
  G.PetroFirmware = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
