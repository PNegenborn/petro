/*
 * PETRO LED controller - ATmega328P @ 16 MHz
 * (c) 2026 Peter Negenborn & Robin van den IJssel
 *
 * - receives 257 bytes per frame from the Z80 (256 LED brightness + 1 tone)
 *     OUT (03h) -> STB_FRAME -> INT1 (rising edge): start of frame
 *     OUT (02h) -> STB_DATA  -> INT0 (rising edge): byte is in the 74HC574
 * - drives the 16x16 matrix: 74HC154 row select + PNP, 2x 74HC595 + ULN2803
 *   columns, 6-bit binary code modulation with a gamma table (64 levels)
 * - gives the Z80 its 50 Hz /INT (PB4, open drain, 10k pull-up on the board)
 * - plays the tone on a piezo (OC1A): f = 31250 / (256 - n) Hz
 *
 * Pins
 *   PD0 PD1 PC4 PC5 PD4 PD5 PD6 PD7 = latched data bits 0..7
 *   PD2 = INT0 STB_DATA     PD3 = INT1 STB_FRAME
 *   PC0..PC3 = row A0..A3   PB0 = 595 /OE   PB2 = 595 RCLK (latch)
 *   PB3 = MOSI -> 595 SER   PB5 = SCK -> 595 SRCLK
 *   PB1 = OC1A piezo        PB4 = Z80 /INT (also ISP MISO)
 *
 * Fuses: lfuse 0xFF (16 MHz crystal), hfuse 0xD9, efuse 0xFD
 */
#define F_CPU 16000000UL
#include <avr/io.h>
#include <avr/interrupt.h>
#include <util/delay.h>
#include <stdint.h>

#define PLANES 6            /* 64 brightness levels */
#define BASE   6            /* timer ticks (2 us each) for the shortest plane */

/* set to 1 if the column order comes out mirrored on your board */
#define COLUMNS_REVERSED 0

static volatile uint8_t  rx[257];
static volatile uint16_t rxi = 999;          /* idle until the first frame start */
static volatile uint8_t  frame_ready;
static uint8_t lut[256];
static uint8_t planes[2][16][PLANES][2];     /* [buffer][row][plane][byte: cols 8-15, cols 0-7] */
static volatile uint8_t front;
static volatile uint8_t swap_req;
static volatile uint8_t int_hold;            /* /INT low for a few display ticks */
static uint8_t row, plane = PLANES - 1;

/* ---------------------------------------------------------------- Z80 bus */
ISR(INT1_vect) { rxi = 0; }

ISR(INT0_vect)
{
    uint8_t d = (PIND & 0xF3) | ((PINC >> 2) & 0x0C);
    uint16_t i = rxi;
    if (i < 257) {
        rx[i] = d;
        if (++i == 257) frame_ready = 1;
        rxi = i;
    }
}

/* ---------------------------------------------------------------- display */
static inline void spi(uint8_t b)
{
    SPDR = b;
    while (!(SPSR & _BV(SPIF)));
}

ISR(TIMER2_COMPA_vect)
{
    /* The data for (row, plane) is already in the 595 shift registers.
     * Planes run 5,4,3,2,1,0 so the slow row change always happens at the
     * start of the longest plane and the short planes only latch + shift. */
    TIMSK2 = 0;                       /* no re-entry, but let INT0/INT1 in */
    sei();
    if (plane == PLANES - 1) {
        PORTB |= _BV(PB0);            /* columns off */
        PORTB |= _BV(PB2); PORTB &= ~_BV(PB2);
        PORTC = (PORTC & 0xF0) | row; /* next row */
        _delay_us(3);                 /* let the old PNP switch off: no ghosting */
        PORTB &= ~_BV(PB0);           /* columns on */
    } else {
        PORTB |= _BV(PB2); PORTB &= ~_BV(PB2);
    }
    /* free running timer: the next compare is exactly one plane later,
     * however late this interrupt was serviced */
    uint8_t dur = BASE << plane;
    uint8_t next = OCR2A + dur;
    OCR2A = next;
    if ((uint8_t)(next - TCNT2) > dur) OCR2A = TCNT2 + 2;   /* already missed: end it now */

    if (int_hold && --int_hold == 0) DDRB &= ~_BV(PB4);   /* release /INT */

    uint8_t np = plane, nr = row;
    if (np == 0) {
        np = PLANES - 1;
        nr = (row + 1) & 15;
        if (nr == 0 && swap_req) { front ^= 1; swap_req = 0; }
    } else np--;
    const uint8_t *p = planes[front][nr][np];
    spi(p[0]);
    spi(p[1]);
    plane = np; row = nr;
    cli();
    TIMSK2 = _BV(OCIE2A);
}

/* ---------------------------------------------------------------- 50 Hz */
ISR(TIMER0_COMPA_vect)
{
    static uint8_t n;
    if (++n & 1) return;              /* 100 Hz compare -> 50 Hz */
    DDRB |= _BV(PB4);                 /* pull /INT low (PORTB4 is 0) */
    int_hold = 3;
}

/* ---------------------------------------------------------------- sound */
static void set_tone(uint8_t n)
{
    static uint8_t cur;
    if (n == cur) return;
    cur = n;
    if (!n) {
        TCCR1A = 0; TCCR1B = 0;
        PORTB &= ~_BV(PB1);
        return;
    }
    OCR1A = 32u * (uint16_t)(256 - n) - 1;  /* 16 MHz / 8 / 2 / (OCR1A+1) */
    TCNT1 = 0;
    TCCR1A = _BV(COM1A0);                   /* toggle OC1A */
    TCCR1B = _BV(WGM12) | _BV(CS11);        /* CTC, clk/8 */
}

/* ---------------------------------------------------------------- frame -> bit planes */
static void build_planes(void)
{
    uint8_t back = front ^ 1;
    for (uint8_t r = 0; r < 16; r++) {
        for (uint8_t k = 0; k < PLANES; k++) { planes[back][r][k][0] = 0; planes[back][r][k][1] = 0; }
        for (uint8_t c = 0; c < 16; c++) {
            uint8_t v = lut[rx[r * 16 + c]];
            if (!v) continue;
            uint8_t col = COLUMNS_REVERSED ? 15 - c : c;
            uint8_t byte = col < 8 ? 1 : 0;
            uint8_t bit = 1 << (col & 7);
            for (uint8_t k = 0; k < PLANES; k++)
                if (v & (1 << k)) planes[back][r][k][byte] |= bit;
        }
    }
}

int main(void)
{
    /* gamma 2.0 table, 0..255 -> 0..63, anything lit stays visible */
    for (uint16_t v = 0; v < 256; v++) {
        uint8_t q = (uint8_t)((v * v * 63UL + 32512UL) / 65025UL);
        if (v && !q) q = 1;
        lut[v] = q;
    }

    PORTB = _BV(PB0);                                        /* columns off */
    DDRB  = _BV(PB0) | _BV(PB1) | _BV(PB2) | _BV(PB3) | _BV(PB5);   /* PB4 = /INT, released */
    PORTC = 0;  DDRC = 0x0F;
    PORTD = 0;  DDRD = 0;

    SPCR = _BV(SPE) | _BV(MSTR);       /* MSB first, mode 0 */
    SPSR = _BV(SPI2X);                 /* 8 MHz */

    EICRA = _BV(ISC01) | _BV(ISC00) | _BV(ISC11) | _BV(ISC10);   /* both rising edge */
    EIFR  = _BV(INTF0) | _BV(INTF1);
    EIMSK = _BV(INT0) | _BV(INT1);

    TCCR2A = 0;                        /* normal mode, free running */
    TCCR2B = _BV(CS21) | _BV(CS20);    /* clk/32 = 2 us per tick */
    OCR2A  = 100;
    TIMSK2 = _BV(OCIE2A);

    TCCR0A = _BV(WGM01);               /* CTC */
    TCCR0B = _BV(CS02) | _BV(CS00);    /* clk/1024 */
    OCR0A  = 155;                      /* 100.16 Hz */
    TIMSK0 = _BV(OCIE0A);

    sei();
    for (;;) {
        if (frame_ready) {
            frame_ready = 0;
            while (swap_req);          /* display has not taken the last one yet */
            build_planes();
            set_tone(rx[256]);
            swap_req = 1;
        }
    }
}
