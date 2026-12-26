/* PETRO - Z80 CPU core
 * Covers the documented instruction set: main, CB, ED, DD/FD (IX/IY, IXH/IXL), DDCB/FDCB.
 * Cycle counts are close to real T-states. Interrupt modes 0/1/2 (0 behaves as RST 38h).
 */
(function (G) {
  'use strict';
  const FC = 1, FN = 2, FPV = 4, F3 = 8, FH = 16, F5 = 32, FZ = 64, FS = 128;
  const SZ53 = new Uint8Array(256), SZ53P = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    const s = (i & 0x80) | (i & 0x28) | (i ? 0 : FZ);
    let p = i; p ^= p >> 4; p ^= p >> 2; p ^= p >> 1;
    SZ53[i] = s; SZ53P[i] = s | ((p & 1) ? 0 : FPV);
  }
  const IMTAB = [0, 0, 1, 2, 0, 0, 1, 2];
  const sx = d => (d < 128 ? d : d - 256);

  class Z80 {
    constructor(bus) { this.bus = bus; this.reset(); }

    reset() {
      this.a = 0xff; this.f = 0xff; this.b = this.c = this.d = this.e = this.h = this.l = 0;
      this.a_ = this.f_ = this.b_ = this.c_ = this.d_ = this.e_ = this.h_ = this.l_ = 0;
      this.ix = this.iy = 0xffff; this.sp = 0xffff; this.pc = 0;
      this.i = this.r = 0; this.iff1 = this.iff2 = 0; this.im = 0;
      this.halted = false; this.eiDelay = false; this.intLine = false; this.idx = 0;
    }

    get bc() { return (this.b << 8) | this.c; } set bc(v) { this.b = (v >> 8) & 255; this.c = v & 255; }
    get de() { return (this.d << 8) | this.e; } set de(v) { this.d = (v >> 8) & 255; this.e = v & 255; }
    get hl() { return (this.h << 8) | this.l; } set hl(v) { this.h = (v >> 8) & 255; this.l = v & 255; }

    rb(a) { return this.bus.read(a & 0xffff); }
    wb(a, v) { this.bus.write(a & 0xffff, v & 255); }
    rw(a) { return this.rb(a) | (this.rb(a + 1) << 8); }
    ww(a, v) { this.wb(a, v); this.wb(a + 1, v >> 8); }
    nb() { const v = this.bus.read(this.pc); this.pc = (this.pc + 1) & 0xffff; return v; }
    nw() { const lo = this.nb(); return lo | (this.nb() << 8); }
    push(v) { this.sp = (this.sp - 1) & 0xffff; this.wb(this.sp, v >> 8); this.sp = (this.sp - 1) & 0xffff; this.wb(this.sp, v); }
    pop() { const v = this.rw(this.sp); this.sp = (this.sp + 2) & 0xffff; return v; }
    incR() { this.r = (this.r & 0x80) | ((this.r + 1) & 0x7f); }

    // ---- index helpers ----
    xy() { return this.idx === 1 ? this.ix : this.iy; }
    setXY(v) { if (this.idx === 1) this.ix = v & 0xffff; else this.iy = v & 0xffff; }
    hlx() { return this.idx === 0 ? this.hl : this.xy(); }
    sethlx(v) { if (this.idx === 0) this.hl = v & 0xffff; else this.setXY(v); }
    getR(r) {
      switch (r) {
        case 0: return this.b; case 1: return this.c; case 2: return this.d; case 3: return this.e;
        case 4: return this.idx === 0 ? this.h : this.xy() >> 8;
        case 5: return this.idx === 0 ? this.l : this.xy() & 255;
        case 7: return this.a;
      }
      return 0;
    }
    setR(r, v) {
      v &= 255;
      switch (r) {
        case 0: this.b = v; break; case 1: this.c = v; break; case 2: this.d = v; break; case 3: this.e = v; break;
        case 4: if (this.idx === 0) this.h = v; else this.setXY((this.xy() & 0xff) | (v << 8)); break;
        case 5: if (this.idx === 0) this.l = v; else this.setXY((this.xy() & 0xff00) | v); break;
        case 7: this.a = v; break;
      }
    }
    getR0(r) { const s = this.idx; this.idx = 0; const v = this.getR(r); this.idx = s; return v; }
    setR0(r, v) { const s = this.idx; this.idx = 0; this.setR(r, v); this.idx = s; }
    memAddr() {
      if (this.idx === 0) return this.hl;
      const d = this.nb(); return (this.xy() + sx(d)) & 0xffff;
    }
    getRP(p) { switch (p) { case 0: return this.bc; case 1: return this.de; case 2: return this.hlx(); default: return this.sp; } }
    setRP(p, v) { v &= 0xffff; switch (p) { case 0: this.bc = v; break; case 1: this.de = v; break; case 2: this.sethlx(v); break; default: this.sp = v; } }
    cond(y) {
      const f = this.f;
      switch (y) {
        case 0: return !(f & FZ); case 1: return !!(f & FZ); case 2: return !(f & FC); case 3: return !!(f & FC);
        case 4: return !(f & FPV); case 5: return !!(f & FPV); case 6: return !(f & FS); default: return !!(f & FS);
      }
    }

    // ---- ALU ----
    add8(v, c) {
      const a = this.a, r = a + v + c, r8 = r & 255;
      this.f = SZ53[r8] | (r > 255 ? FC : 0) | ((a ^ v ^ r) & FH) | (((a ^ ~v) & (a ^ r) & 0x80) ? FPV : 0);
      this.a = r8;
    }
    sub8(v, c, store) {
      const a = this.a, r = a - v - c, r8 = r & 255;
      this.f = SZ53[r8] | FN | (r < 0 ? FC : 0) | ((a ^ v ^ r) & FH) | (((a ^ v) & (a ^ r) & 0x80) ? FPV : 0);
      if (store) this.a = r8; else this.f = (this.f & ~0x28) | (v & 0x28);
    }
    alu(y, v) {
      switch (y) {
        case 0: this.add8(v, 0); break;
        case 1: this.add8(v, this.f & FC); break;
        case 2: this.sub8(v, 0, true); break;
        case 3: this.sub8(v, this.f & FC, true); break;
        case 4: this.a &= v; this.f = SZ53P[this.a] | FH; break;
        case 5: this.a ^= v; this.f = SZ53P[this.a]; break;
        case 6: this.a |= v; this.f = SZ53P[this.a]; break;
        case 7: this.sub8(v, 0, false); break;
      }
    }
    inc8(v) { const r = (v + 1) & 255; this.f = (this.f & FC) | SZ53[r] | (v === 0x7f ? FPV : 0) | ((v & 15) === 15 ? FH : 0); return r; }
    dec8(v) { const r = (v - 1) & 255; this.f = (this.f & FC) | FN | SZ53[r] | (v === 0x80 ? FPV : 0) | ((v & 15) === 0 ? FH : 0); return r; }
    add16(a, b) {
      const r = a + b;
      this.f = (this.f & (FS | FZ | FPV)) | (r > 0xffff ? FC : 0) | (((a ^ b ^ r) >> 8) & FH) | ((r >> 8) & 0x28);
      return r & 0xffff;
    }
    adc16(a, b) {
      const r = a + b + (this.f & FC);
      this.f = (r > 0xffff ? FC : 0) | (((a ^ b ^ r) >> 8) & FH) | (((a ^ ~b) & (a ^ r) & 0x8000) ? FPV : 0) |
        ((r >> 8) & (FS | 0x28)) | ((r & 0xffff) ? 0 : FZ);
      return r & 0xffff;
    }
    sbc16(a, b) {
      const r = a - b - (this.f & FC);
      this.f = FN | (r < 0 ? FC : 0) | (((a ^ b ^ r) >> 8) & FH) | (((a ^ b) & (a ^ r) & 0x8000) ? FPV : 0) |
        ((r >> 8) & (FS | 0x28)) | ((r & 0xffff) ? 0 : FZ);
      return r & 0xffff;
    }
    rot(y, v) {
      let r, c;
      switch (y) {
        case 0: c = v >> 7; r = ((v << 1) | c) & 255; break;
        case 1: c = v & 1; r = (v >> 1) | (c << 7); break;
        case 2: c = v >> 7; r = ((v << 1) | (this.f & FC)) & 255; break;
        case 3: c = v & 1; r = (v >> 1) | ((this.f & FC) << 7); break;
        case 4: c = v >> 7; r = (v << 1) & 255; break;
        case 5: c = v & 1; r = (v >> 1) | (v & 0x80); break;
        case 6: c = v >> 7; r = ((v << 1) | 1) & 255; break;
        default: c = v & 1; r = v >> 1; break;
      }
      this.f = SZ53P[r] | c;
      return r;
    }
    bit(b, v) {
      const t = v & (1 << b);
      this.f = (this.f & FC) | FH | (v & 0x28) | (t ? (b === 7 ? FS : 0) : (FZ | FPV));
    }
    daa() {
      let a = this.a; const f = this.f; let corr = 0, c = f & FC, h;
      if ((f & FH) || (a & 15) > 9) corr |= 6;
      if (c || a > 0x99) { corr |= 0x60; c = FC; }
      if (f & FN) { h = ((f & FH) && (a & 15) < 6) ? FH : 0; a = (a - corr) & 255; }
      else { h = (a & 15) > 9 ? FH : 0; a = (a + corr) & 255; }
      this.f = SZ53P[a] | c | h | (f & FN); this.a = a;
    }

    // ---- execution ----
    interrupt() {
      this.intLine = false; this.halted = false; this.iff1 = this.iff2 = 0;
      this.push(this.pc); this.incR();
      if (this.im === 2) { this.pc = this.rw((this.i << 8) | 0xff); return 19; }
      this.pc = 0x38; return 13;
    }
    nmi() { this.halted = false; this.iff2 = this.iff1; this.iff1 = 0; this.push(this.pc); this.pc = 0x66; return 11; }

    step() {
      if (this.intLine && this.iff1 && !this.eiDelay) return this.interrupt();
      this.eiDelay = false;
      if (this.halted) { this.incR(); return 4; }
      let op = this.nb(); this.incR();
      let cyc = 0; this.idx = 0;
      while (op === 0xdd || op === 0xfd) { this.idx = op === 0xdd ? 1 : 2; op = this.nb(); this.incR(); cyc += 4; }
      if (op === 0xcb) return cyc + this.execCB();
      if (op === 0xed) { this.idx = 0; return cyc + this.execED(); }
      return cyc + this.exec(op);
    }

    exec(op) {
      const x = op >> 6, y = (op >> 3) & 7, z = op & 7, p = y >> 1, q = y & 1;
      if (x === 0) {
        switch (z) {
          case 0: {
            if (y === 0) return 4;
            if (y === 1) { let t = this.a; this.a = this.a_; this.a_ = t; t = this.f; this.f = this.f_; this.f_ = t; return 4; }
            const d = sx(this.nb());
            if (y === 2) { this.b = (this.b - 1) & 255; if (this.b) { this.pc = (this.pc + d) & 0xffff; return 13; } return 8; }
            if (y === 3 || this.cond(y - 4)) { this.pc = (this.pc + d) & 0xffff; return 12; }
            return 7;
          }
          case 1:
            if (q === 0) { this.setRP(p, this.nw()); return this.idx ? 10 : 10; }
            this.sethlx(this.add16(this.hlx(), this.getRP(p))); return 11;
          case 2:
            switch (y) {
              case 0: this.wb(this.bc, this.a); return 7;
              case 1: this.a = this.rb(this.bc); return 7;
              case 2: this.wb(this.de, this.a); return 7;
              case 3: this.a = this.rb(this.de); return 7;
              case 4: this.ww(this.nw(), this.hlx()); return 16;
              case 5: this.sethlx(this.rw(this.nw())); return 16;
              case 6: this.wb(this.nw(), this.a); return 13;
              default: this.a = this.rb(this.nw()); return 13;
            }
          case 3:
            this.setRP(p, this.getRP(p) + (q ? -1 : 1)); return 6;
          case 4: case 5: {
            if (y === 6) {
              const ad = this.memAddr(); const v = this.rb(ad);
              this.wb(ad, z === 4 ? this.inc8(v) : this.dec8(v)); return this.idx ? 19 : 11;
            }
            const v = this.getR(y); this.setR(y, z === 4 ? this.inc8(v) : this.dec8(v)); return 4;
          }
          case 6:
            if (y === 6) { const ad = this.memAddr(); this.wb(ad, this.nb()); return this.idx ? 15 : 10; }
            this.setR(y, this.nb()); return 7;
          default: {
            const a = this.a, f = this.f;
            switch (y) {
              case 0: { const c = a >> 7; this.a = ((a << 1) | c) & 255; this.f = (f & (FS | FZ | FPV)) | (this.a & 0x28) | c; break; }
              case 1: { const c = a & 1; this.a = (a >> 1) | (c << 7); this.f = (f & (FS | FZ | FPV)) | (this.a & 0x28) | c; break; }
              case 2: { const c = a >> 7; this.a = ((a << 1) | (f & FC)) & 255; this.f = (f & (FS | FZ | FPV)) | (this.a & 0x28) | c; break; }
              case 3: { const c = a & 1; this.a = (a >> 1) | ((f & FC) << 7); this.f = (f & (FS | FZ | FPV)) | (this.a & 0x28) | c; break; }
              case 4: this.daa(); break;
              case 5: this.a = a ^ 255; this.f = (f & (FS | FZ | FPV | FC)) | FH | FN | (this.a & 0x28); break;
              case 6: this.f = (f & (FS | FZ | FPV)) | FC | (a & 0x28); break;
              default: this.f = ((f & (FS | FZ | FPV)) | ((f & FC) ? FH : 0) | ((f & FC) ^ FC) | (a & 0x28)); break;
            }
            return 4;
          }
        }
      }
      if (x === 1) {
        if (op === 0x76) { this.halted = true; return 4; }
        if (y === 6) { const ad = this.memAddr(); this.wb(ad, this.getR0(z)); return this.idx ? 15 : 7; }
        if (z === 6) { const ad = this.memAddr(); this.setR0(y, this.rb(ad)); return this.idx ? 15 : 7; }
        this.setR(y, this.getR(z)); return 4;
      }
      if (x === 2) {
        if (z === 6) { this.alu(y, this.rb(this.memAddr())); return this.idx ? 15 : 7; }
        this.alu(y, this.getR(z)); return 4;
      }
      // x === 3
      switch (z) {
        case 0: if (this.cond(y)) { this.pc = this.pop(); return 11; } return 5;
        case 1:
          if (q === 0) {
            const v = this.pop();
            if (p === 3) { this.a = v >> 8; this.f = v & 255; } else this.setRP(p, v);
            return 10;
          }
          switch (p) {
            case 0: this.pc = this.pop(); return 10;
            case 1: {
              let t;
              t = this.b; this.b = this.b_; this.b_ = t; t = this.c; this.c = this.c_; this.c_ = t;
              t = this.d; this.d = this.d_; this.d_ = t; t = this.e; this.e = this.e_; this.e_ = t;
              t = this.h; this.h = this.h_; this.h_ = t; t = this.l; this.l = this.l_; this.l_ = t;
              return 4;
            }
            case 2: this.pc = this.hlx(); return 4;
            default: this.sp = this.hlx(); return 6;
          }
        case 2: { const nn = this.nw(); if (this.cond(y)) this.pc = nn; return 10; }
        case 3:
          switch (y) {
            case 0: this.pc = this.nw(); return 10;
            case 2: { const n = this.nb(); this.bus.out((this.a << 8) | n, this.a); return 11; }
            case 3: { const n = this.nb(); this.a = this.bus.in((this.a << 8) | n) & 255; return 11; }
            case 4: { const v = this.rw(this.sp); this.ww(this.sp, this.hlx()); this.sethlx(v); return 19; }
            case 5: { const t = this.de; this.de = this.hl; this.hl = t; return 4; }
            case 6: this.iff1 = this.iff2 = 0; return 4;
            case 7: this.iff1 = this.iff2 = 1; this.eiDelay = true; return 4;
            default: return 4;
          }
        case 4: { const nn = this.nw(); if (this.cond(y)) { this.push(this.pc); this.pc = nn; return 17; } return 10; }
        case 5:
          if (q === 0) { this.push(p === 3 ? ((this.a << 8) | this.f) : this.getRP(p)); return 11; }
          if (p === 0) { const nn = this.nw(); this.push(this.pc); this.pc = nn; return 17; }
          return 4;
        case 6: this.alu(y, this.nb()); return 7;
        default: this.push(this.pc); this.pc = y * 8; return 11;
      }
    }

    execCB() {
      if (this.idx) {
        const d = sx(this.nb()); const op = this.nb();
        const ad = (this.xy() + d) & 0xffff;
        const x = op >> 6, y = (op >> 3) & 7, z = op & 7;
        let v = this.rb(ad);
        if (x === 1) { this.bit(y, v); this.f = (this.f & ~0x28) | ((ad >> 8) & 0x28); return 20; }
        v = x === 0 ? this.rot(y, v) : x === 2 ? (v & ~(1 << y)) & 255 : (v | (1 << y));
        this.wb(ad, v); if (z !== 6) this.setR0(z, v);
        return 23;
      }
      const op = this.nb(); this.incR();
      const x = op >> 6, y = (op >> 3) & 7, z = op & 7;
      let v = z === 6 ? this.rb(this.hl) : this.getR(z);
      if (x === 1) { this.bit(y, v); return z === 6 ? 12 : 8; }
      v = x === 0 ? this.rot(y, v) : x === 2 ? (v & ~(1 << y)) & 255 : (v | (1 << y));
      if (z === 6) { this.wb(this.hl, v); return 15; }
      this.setR(z, v); return 8;
    }

    execED() {
      const op = this.nb(); this.incR();
      const x = op >> 6, y = (op >> 3) & 7, z = op & 7, p = y >> 1, q = y & 1;
      if (x === 1) {
        switch (z) {
          case 0: { const v = this.bus.in(this.bc) & 255; if (y !== 6) this.setR(y, v); this.f = (this.f & FC) | SZ53P[v]; return 12; }
          case 1: this.bus.out(this.bc, y === 6 ? 0 : this.getR(y)); return 12;
          case 2: { const v = this.getRP(p); this.hl = q === 0 ? this.sbc16(this.hl, v) : this.adc16(this.hl, v); return 15; }
          case 3: { const nn = this.nw(); if (q === 0) this.ww(nn, this.getRP(p)); else this.setRP(p, this.rw(nn)); return 20; }
          case 4: { const v = this.a; this.a = 0; this.sub8(v, 0, true); return 8; }
          case 5: this.pc = this.pop(); this.iff1 = this.iff2; return 14;
          case 6: this.im = IMTAB[y]; return 8;
          default:
            switch (y) {
              case 0: this.i = this.a; return 9;
              case 1: this.r = this.a; return 9;
              case 2: this.a = this.i; this.f = (this.f & FC) | SZ53[this.a] | (this.iff2 ? FPV : 0); return 9;
              case 3: this.a = this.r; this.f = (this.f & FC) | SZ53[this.a] | (this.iff2 ? FPV : 0); return 9;
              case 4: { const v = this.rb(this.hl); this.wb(this.hl, ((this.a << 4) | (v >> 4)) & 255); this.a = (this.a & 0xf0) | (v & 15); this.f = (this.f & FC) | SZ53P[this.a]; return 18; }
              case 5: { const v = this.rb(this.hl); this.wb(this.hl, ((v << 4) | (this.a & 15)) & 255); this.a = (this.a & 0xf0) | (v >> 4); this.f = (this.f & FC) | SZ53P[this.a]; return 18; }
              default: return 8;
            }
        }
      }
      if (x === 2 && z <= 3 && y >= 4) return this.block(y, z);
      return 8;
    }

    block(y, z) {
      const step = (y & 1) ? -1 : 1, rep = y >= 6;
      if (z === 0) {
        const v = this.rb(this.hl); this.wb(this.de, v);
        this.hl = this.hl + step; this.de = this.de + step;
        const bc = (this.bc - 1) & 0xffff; this.bc = bc;
        const n = (v + this.a) & 255;
        this.f = (this.f & (FS | FZ | FC)) | (bc ? FPV : 0) | (n & F3) | ((n & 2) ? F5 : 0);
        if (rep && bc) { this.pc = (this.pc - 2) & 0xffff; return 21; }
        return 16;
      }
      if (z === 1) {
        const v = this.rb(this.hl), r = (this.a - v) & 255, h = (this.a ^ v ^ r) & FH;
        this.hl = this.hl + step; const bc = (this.bc - 1) & 0xffff; this.bc = bc;
        let f = (this.f & FC) | FN | (r & FS) | (r ? 0 : FZ) | h | (bc ? FPV : 0);
        const n = (r - (h ? 1 : 0)) & 255; f |= (n & F3) | ((n & 2) ? F5 : 0); this.f = f;
        if (rep && bc && r) { this.pc = (this.pc - 2) & 0xffff; return 21; }
        return 16;
      }
      if (z === 2) {
        const v = this.bus.in(this.bc) & 255; this.wb(this.hl, v); this.hl = this.hl + step;
        this.b = (this.b - 1) & 255; this.f = (this.f & FC) | FN | (this.b ? 0 : FZ);
        if (rep && this.b) { this.pc = (this.pc - 2) & 0xffff; return 21; }
        return 16;
      }
      this.b = (this.b - 1) & 255; const v = this.rb(this.hl); this.bus.out(this.bc, v); this.hl = this.hl + step;
      this.f = (this.f & FC) | FN | (this.b ? 0 : FZ);
      if (rep && this.b) { this.pc = (this.pc - 2) & 0xffff; return 21; }
      return 16;
    }
  }

  G.Z80 = Z80;
  if (typeof module !== 'undefined') module.exports = Z80;
})(typeof window !== 'undefined' ? window : globalThis);
