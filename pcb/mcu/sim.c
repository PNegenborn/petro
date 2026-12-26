/* simavr test bench for petro_led: fake Z80 bus, 74HC595 chain, rows, light meter */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <simavr/sim_avr.h>
#include <simavr/sim_elf.h>
#include <simavr/avr_ioport.h>
#include <simavr/avr_spi.h>

static avr_t *avr;
static uint16_t shift, latched; static int oe = 1, rowsel = 0;
static uint64_t last; static double energy[16][16]; static int measuring;
static int latch_prev, pb1_prev, toggles, int_prev, int_pulses;
static uint8_t frame[257]; static int sendi = -1;

static int pending_row_latch = 0, plane_i = 0; static uint16_t pend_data;
static int scans[16];
static void credit(int row, int plane, uint16_t data) {
    if (!measuring) return;
    if (plane == 5) scans[row]++;
    for (int c = 0; c < 16; c++) if (data & (1 << c)) energy[row][c] += (double)(6 << plane);
}
static void account(void) { last = avr->cycle; }
static void spi_out(struct avr_irq_t *irq, uint32_t v, void *p) { shift = (shift << 8) | (v & 0xff); }
static void portb(struct avr_irq_t *irq, uint32_t v, void *p) {
    account();
    int latch = (v >> 2) & 1;
    if (latch && !latch_prev) {
        static int logn; static uint64_t lastl;
        if (measuring && logn < 40) { printf("  t=%8.2fus  latch %04x  row=%d  dt=%.2fus oe=%d\n", (avr->cycle)/16.0, shift, rowsel, (avr->cycle-lastl)/16.0, (int)(v&1)); logn++; }
        lastl = avr->cycle;
        /* 595 #1 (U10) receives the bits last: cols 0-7 = low byte; QA = bit0 */
        latched = shift;
        if (v & 1) { pending_row_latch = 1; pend_data = latched; }        /* OE high: plane 5 of a new row */
        else { plane_i--; if (plane_i >= 0) credit(rowsel, plane_i, latched); }
    }
    latch_prev = latch;
    oe = v & 1;
    int b1 = (v >> 1) & 1; if (b1 != pb1_prev && measuring) toggles++; pb1_prev = b1;
}
static int row_order_ok = 1, prev_row = -1, stop_req = 0, start_req = 0;
static void portc(struct avr_irq_t *irq, uint32_t v, void *p) {
    account(); rowsel = v & 15;
    if (pending_row_latch && stop_req && rowsel == 0) measuring = 0;
    if (pending_row_latch && start_req && rowsel == 0) { start_req = 0; memset(energy, 0, sizeof energy); memset(scans, 0, sizeof scans); measuring = 1; }
    if (pending_row_latch) { pending_row_latch = 0; plane_i = 5; credit(rowsel, 5, pend_data);
        if (prev_row >= 0 && rowsel != ((prev_row + 1) & 15)) row_order_ok = 0; prev_row = rowsel; }
}

static avr_irq_t *pd[8], *pc[8];
static void setdata(uint8_t d) {
    avr_raise_irq(pd[0], d & 1); avr_raise_irq(pd[1], (d >> 1) & 1);
    avr_raise_irq(pc[4], (d >> 2) & 1); avr_raise_irq(pc[5], (d >> 3) & 1);
    for (int b = 4; b < 8; b++) avr_raise_irq(pd[b], (d >> b) & 1);
}
/* Z80 side: OUT (03h) then 257x OUT (02h) every 140 cycles (35 T-states @ 4 MHz) */
static avr_cycle_count_t z80(avr_t *a, avr_cycle_count_t when, void *p) {
    if (sendi == -1) { printf("z80 start @%llu EIMSK=%02x EICRA=%02x SREG=%02x PIND=%02x\n", (unsigned long long)when, avr->data[0x3d], avr->data[0x69], avr->data[0x5f], avr->data[0x29]); avr_raise_irq(pd[3], 0); avr_raise_irq(pd[3], 1); sendi = 0; return when + 100; }
    if (sendi < 257) {
        avr_raise_irq(pd[2], 0);
        setdata(frame[sendi]);              /* 574 latches at the end of the strobe */
        avr_raise_irq(pd[2], 1);
        sendi++; return when + 140;
    }
    sendi = -1; return when + 320000 - 257 * 140 - 100;   /* next frame 20 ms later */
}
static avr_cycle_count_t watch_int(avr_t *a, avr_cycle_count_t when, void *p) {
    int low = (avr->data[0x24] >> 4) & 1;   /* DDRB bit 4 set = /INT pulled low */
    if (low && !int_prev) int_pulses++;
    int_prev = low;
    return when + 64;
}
static avr_cycle_count_t start_measure(avr_t *a, avr_cycle_count_t when, void *p) {
    account(); start_req = 1; toggles = 0; int_pulses = 0; return 0;
}

int main(void) {
    elf_firmware_t f; memset(&f, 0, sizeof f);
    if (elf_read_firmware("petro_led.elf", &f)) { puts("elf?"); return 1; }
    avr = avr_make_mcu_by_name("atmega328p"); avr_init(avr); avr->frequency = 16000000; avr_load_firmware(avr, &f);
    for (int b = 0; b < 8; b++) { pd[b] = avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ('D'), b); pc[b] = avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ('C'), b); }
    avr_irq_register_notify(avr_io_getirq(avr, AVR_IOCTL_SPI_GETIRQ(0), SPI_IRQ_OUTPUT), spi_out, NULL);
    avr_irq_register_notify(avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ('B'), IOPORT_IRQ_PIN_ALL), portb, NULL);
    avr_irq_register_notify(avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ('C'), IOPORT_IRQ_PIN_ALL), portc, NULL);
    for (int i = 0; i < 256; i++) frame[i] = i;   /* led (r,c) = r*16 + c */
    frame[256] = 200;                             /* tone: 31250/56 = 558 Hz */
    avr_raise_irq(pd[2], 1); avr_raise_irq(pd[3], 1);
    avr_cycle_timer_register(avr, 16000 * 5, z80, NULL);        /* frame at 5 ms */
    avr_cycle_timer_register(avr, 16000 * 60, start_measure, NULL);
    avr_cycle_timer_register(avr, 64, watch_int, NULL);
    while (avr->cycle < 16000ULL * 300) { if (avr->cycle > 16000ULL * 260) stop_req = 1; { int st = avr_run(avr); if (st == cpu_Done || st == cpu_Crashed) { printf("cpu state %d\n", st); break; } } }
    account();
    printf("dbg: rxi=%d frame_ready=%d swap_req=%d front=%d latched=%04x oe=%d\n", avr->data[ADDR_RXI]|(avr->data[ADDR_RXI+1]<<8), avr->data[ADDR_FR], avr->data[ADDR_SW], avr->data[ADDR_FRONT], latched, oe);
    double mx = 0; for (int r = 0; r < 16; r++) for (int c = 0; c < 16; c++) if (energy[r][c] > mx) mx = energy[r][c];
    { unsigned ocr = avr->data[0x88] | (avr->data[0x89] << 8); printf("measured 200 ms.  /INT pulses: %d (expect ~10)   tone: OCR1A=%u -> %.1f Hz (expect 558.0), TCCR1A=%02x TCCR1B=%02x\n", int_pulses, ocr, 16e6 / (2.0 * 8 * (ocr + 1)), avr->data[0x80], avr->data[0x81]); }
    double total = 0; for (int r = 0; r < 16; r++) for (int c = 0; c < 16; c++) total += energy[r][c];
    printf("rows scanned in order: %s\n", row_order_ok ? "yes" : "NO");
    int bad = 0;
    for (int r = 0; r < 16; r++) for (int c = 0; c < 16; c++) {
        int v = r * 16 + c; int q = (v * v * 63 + 32512) / 65025; if (v && !q) q = 1;
        double got = energy[r][c] / (6.0 * scans[r]);
        if (got != q) { if (bad < 8) printf("  led r%d c%d v=%d expect %d got %.1f\n", r, c, v, q, got); bad++; }

    }
    printf("LEDs outside tolerance: %d / 256\n", bad);
    printf("samples (row 8, cols 0..15 expected lut vs measured):\n ");
    for (int c = 0; c < 16; c += 3) { int v = 128 + c; int q = (v * v * 63 + 32512) / 65025; printf(" c%d %d/%.1f", c, q, energy[8][c] / (6.0 * scans[8])); }
    printf("\n");
    return 0;
}
