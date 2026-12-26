/* PETRO - the board: EPROM, RAM, key port, tone generator, 50 Hz interrupt */
(function (G) {
  'use strict';
  const CPU_HZ = 4000000, FPS = 50, T_FRAME = CPU_HZ / FPS;

  class PetroMachine {
    constructor() {
      this.rom = new Uint8Array(0x8000).fill(0xff);
      this.ram = new Uint8Array(0x8000);
      this.keys = 0;
      this.tone = 0;
      // the ATmega328 LED controller: receives 257 bytes per frame
      this.rx = new Uint8Array(257); this.rxi = 999;
      this.display = new Uint8Array(256);   // brightness as shown, after the controller's gamma table
      this.lut = new Uint8Array(256);
      for (let v = 0; v < 256; v++) { let q = Math.floor((v * v * 63 + 32512) / 65025); if (v && !q) q = 1; this.lut[v] = q; }
      this.onTone = null;
      this.cpu = new G.Z80(this);
      this.load = 0;          // fraction of the frame the CPU was busy
      this.frames = 0;
    }
    read(a) { return a < 0x8000 ? this.rom[a] : this.ram[a - 0x8000]; }
    write(a, v) { if (a >= 0x8000) this.ram[a - 0x8000] = v; }
    // 74HC138 I/O decode: A7 = 0, A1..A0 select the port
    in(port) { return (port & 0x83) === 0 ? this.keys & 0x1f : 0xff; }
    out(port, v) {
      if (port & 0x80) return;
      const p = port & 3;
      if (p === 3) this.rxi = 0;
      else if (p === 2 && this.rxi < 257) {
        this.rx[this.rxi++] = v;
        if (this.rxi === 257) {
          for (let i = 0; i < 256; i++) this.display[i] = this.lut[this.rx[i]];
          this.setTone(this.rx[256]);
        }
      }
    }
    setTone(v) { if (v !== this.tone) { this.tone = v; if (this.onTone) this.onTone(v); } }
    burn(image) { this.rom.fill(0xff); this.rom.set(image.subarray(0, 0x8000)); }
    reset(clearRam) {
      if (clearRam) for (let i = 0; i < this.ram.length; i++) this.ram[i] = (Math.random() * 256) | 0; // SRAM powers up random
      this.cpu.reset(); this.rxi = 999; this.display.fill(0); this.setTone(0);
    }
    runFrame() {
      const cpu = this.cpu;
      cpu.intLine = true;
      let t = 0, busy = 0;
      while (t < T_FRAME) {
        if (cpu.halted && !(cpu.intLine && cpu.iff1)) { t = T_FRAME; break; }
        const c = cpu.step();
        t += c; busy += c;
      }
      this.load = this.load * 0.9 + 0.1 * Math.min(1, busy / T_FRAME);
      this.frames++;
    }
    get framebuffer() { return this.ram.subarray(0, 256); }
  }
  PetroMachine.CPU_HZ = CPU_HZ; PetroMachine.FPS = FPS;

  G.PetroMachine = PetroMachine;
  if (typeof module !== 'undefined') module.exports = PetroMachine;
})(typeof window !== 'undefined' ? window : globalThis);
