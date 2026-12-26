/* PETRO - two-pass Z80 assembler
 * Syntax: label:  MNEMONIC operands  ; comment
 * Directives: ORG, EQU, DB/DEFB/DM, DW/DEFW, DS/DEFS, END
 * Numbers: 123, 0FFh, 0xFF, $FF, %1010, 0b1010, 'A'.  $ = current address.
 */
(function (G) {
  'use strict';

  const R8 = { B: 0, C: 1, D: 2, E: 3, H: 4, L: 5, A: 7 };
  const RX8 = { IXH: [1, 4], IXL: [1, 5], IYH: [2, 4], IYL: [2, 5] };
  const RR = ['BC', 'DE', 'HL', 'SP', 'AF', 'IX', 'IY', "AF'"];
  const CC = { NZ: 0, Z: 1, NC: 2, C: 3, PO: 4, PE: 5, P: 6, M: 7 };
  const ALU = { ADD: 0, ADC: 1, SUB: 2, SBC: 3, AND: 4, XOR: 5, OR: 6, CP: 7 };
  const ROT = { RLC: 0, RRC: 1, RL: 2, RR: 3, SLA: 4, SRA: 5, SLL: 6, SL1: 6, SRL: 7 };
  const SIMPLE = {
    NOP: [0x00], HALT: [0x76], DI: [0xf3], EI: [0xfb], EXX: [0xd9], RLCA: [0x07], RRCA: [0x0f], RLA: [0x17], RRA: [0x1f],
    DAA: [0x27], CPL: [0x2f], SCF: [0x37], CCF: [0x3f], NEG: [0xed, 0x44], RETI: [0xed, 0x4d], RETN: [0xed, 0x45],
    RLD: [0xed, 0x6f], RRD: [0xed, 0x67], LDI: [0xed, 0xa0], LDD: [0xed, 0xa8], LDIR: [0xed, 0xb0], LDDR: [0xed, 0xb8],
    CPI: [0xed, 0xa1], CPD: [0xed, 0xa9], CPIR: [0xed, 0xb1], CPDR: [0xed, 0xb9], INI: [0xed, 0xa2], IND: [0xed, 0xaa],
    INIR: [0xed, 0xb2], INDR: [0xed, 0xba], OUTI: [0xed, 0xa3], OUTD: [0xed, 0xab], OTIR: [0xed, 0xb3], OTDR: [0xed, 0xbb]
  };

  class AsmError extends Error { }

  // ---------- expression evaluator ----------
  function tokenizeExpr(s) {
    const t = []; let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === "'" && s[i + 2] === "'") { t.push({ k: 'n', v: s.charCodeAt(i + 1) }); i += 3; continue; }
      if (ch === '$' && /[0-9A-Fa-f]/.test(s[i + 1] || '')) {
        let j = i + 1; while (j < s.length && /[0-9A-Fa-f]/.test(s[j])) j++;
        t.push({ k: 'n', v: parseInt(s.slice(i + 1, j), 16) }); i = j; continue;
      }
      if (ch === '$') { t.push({ k: 'pc' }); i++; continue; }
      if (ch === '%' && /[01]/.test(s[i + 1] || '') && (t.length === 0 || t[t.length - 1].k === 'op' && t[t.length - 1].v !== ')')) {
        let j = i + 1; while (j < s.length && /[01]/.test(s[j])) j++;
        t.push({ k: 'n', v: parseInt(s.slice(i + 1, j), 2) }); i = j; continue;
      }
      if (/[0-9]/.test(ch)) {
        let j = i; while (j < s.length && /[0-9A-Za-z]/.test(s[j])) j++;
        const w = s.slice(i, j); let v;
        if (/^0x[0-9a-f]+$/i.test(w)) v = parseInt(w.slice(2), 16);
        else if (/^0b[01]+$/i.test(w)) v = parseInt(w.slice(2), 2);
        else if (/^[0-9][0-9a-f]*h$/i.test(w)) v = parseInt(w.slice(0, -1), 16);
        else if (/^[0-9]+$/.test(w)) v = parseInt(w, 10);
        else throw new AsmError('bad number: ' + w);
        t.push({ k: 'n', v }); i = j; continue;
      }
      if (/[A-Za-z_.]/.test(ch)) {
        let j = i; while (j < s.length && /[\w.]/.test(s[j])) j++;
        t.push({ k: 's', v: s.slice(i, j).toUpperCase() }); i = j; continue;
      }
      const two = s.substr(i, 2);
      if (two === '<<' || two === '>>') { t.push({ k: 'op', v: two }); i += 2; continue; }
      if ('+-*/%&|^~()'.includes(ch)) { t.push({ k: 'op', v: ch }); i++; continue; }
      throw new AsmError("unexpected '" + ch + "' in expression");
    }
    return t;
  }
  const PREC = { '|': 1, '^': 2, '&': 3, '<<': 4, '>>': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };

  function evalExpr(s, ctx) {
    const t = tokenizeExpr(s); let i = 0;
    function prim() {
      const tk = t[i++];
      if (!tk) throw new AsmError('incomplete expression');
      if (tk.k === 'n') return tk.v;
      if (tk.k === 'pc') return ctx.pc;
      if (tk.k === 's') {
        if ((tk.v === 'LOW' || tk.v === 'HIGH') && t[i] && !(t[i].k === 'op' && ')+-*/%&|^<>'.includes(t[i].v[0]) && t[i].v !== '(')) {
          const v = prim(); return tk.v === 'LOW' ? v & 255 : (v >> 8) & 255;
        }
        if (ctx.syms.has(tk.v)) return ctx.syms.get(tk.v);
        if (ctx.pass === 2) throw new AsmError('undefined symbol: ' + tk.v);
        ctx.undef = true; return 0;
      }
      if (tk.v === '(') { const v = expr(0); if (!t[i] || t[i].v !== ')') throw new AsmError('missing )'); i++; return v; }
      if (tk.v === '-') return -prim();
      if (tk.v === '+') return prim();
      if (tk.v === '~') return ~prim();
      throw new AsmError('unexpected ' + tk.v);
    }
    function expr(minp) {
      let l = prim();
      while (i < t.length && t[i].k === 'op' && PREC[t[i].v] > minp) {
        const op = t[i++].v; const r = expr(PREC[op]);
        switch (op) {
          case '+': l += r; break; case '-': l -= r; break; case '*': l *= r; break;
          case '/': l = r ? Math.trunc(l / r) : 0; break; case '%': l = r ? l % r : 0; break;
          case '&': l &= r; break; case '|': l |= r; break; case '^': l ^= r; break;
          case '<<': l <<= r; break; case '>>': l >>= r; break;
        }
      }
      return l;
    }
    const v = expr(0);
    if (i < t.length) throw new AsmError('junk in expression: ' + s);
    return v;
  }

  // ---------- operand parsing ----------
  function wraps(s) {
    if (s[0] !== '(' || s[s.length - 1] !== ')') return false;
    let d = 0;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '(') d++; else if (s[i] === ')') { d--; if (d === 0 && i < s.length - 1) return false; }
    }
    return true;
  }
  function parseOp(raw) {
    const s = raw.trim(); const u = s.toUpperCase().replace(/\s+/g, '');
    if (u in R8) return { t: 'r8', r: R8[u], idx: 0, u };
    if (u in RX8) return { t: 'r8', r: RX8[u][1], idx: RX8[u][0], u };
    if (RR.includes(u)) return { t: 'rr', u };
    if (u === 'I' || u === 'R') return { t: 'ir', u };
    if (wraps(u)) {
      const inner = u.slice(1, -1);
      if (inner === 'HL') return { t: 'r8', r: 6, idx: 0, u: '(HL)' };
      if (inner === 'BC' || inner === 'DE' || inner === 'SP') return { t: 'ind', u: inner };
      if (inner === 'C') return { t: 'indc' };
      const m = /^(IX|IY)(([+-]).*)?$/.exec(inner);
      if (m) return { t: 'r8', r: 6, idx: m[1] === 'IX' ? 1 : 2, disp: m[2] ? m[2] : '0', u: '(' + m[1] + ')' };
      return { t: 'mem', e: s.trim().slice(1, -1) };
    }
    return { t: 'imm', e: s, u };
  }
  function splitOps(s) {
    const out = []; let cur = '', d = 0, q = null;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (q) { cur += ch; if (ch === q) q = null; continue; }
      if (ch === '"' || (ch === "'" && s[i + 2] === "'")) { q = ch; cur += ch; continue; }
      if (ch === '(') d++; if (ch === ')') d--;
      if (ch === ',' && d === 0) { out.push(cur.trim()); cur = ''; continue; }
      cur += ch;
    }
    if (cur.trim() !== '') out.push(cur.trim());
    return out;
  }
  function stripComment(s) {
    let q = null;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (q) { if (ch === q) q = null; continue; }
      if (ch === '"') { q = ch; continue; }
      if (ch === "'" && s[i + 2] === "'") { i += 2; continue; }
      if (ch === ';') return s.slice(0, i);
    }
    return s;
  }

  // ---------- encoder ----------
  function encode(mn, ops, ctx) {
    const ev = e => evalExpr(e, ctx);
    const n8 = e => { const v = ev(e); if (ctx.pass === 2 && (v < -128 || v > 255)) throw new AsmError('byte out of range: ' + v); return v & 255; };
    const n16 = e => { const v = ev(e) & 0xffff; return [v & 255, v >> 8]; };
    const pre = o => (o.idx === 1 ? [0xdd] : o.idx === 2 ? [0xfd] : []);
    const disp = o => {
      if (!(o.r === 6 && o.idx)) return [];
      const v = ev(o.disp); if (ctx.pass === 2 && (v < -128 || v > 127)) throw new AsmError('index offset out of range');
      return [v & 255];
    };
    const rp = u => ({ BC: 0, DE: 1, HL: 2, SP: 3 }[u]);
    const xyPre = u => (u === 'IX' ? [0xdd] : u === 'IY' ? [0xfd] : []);
    const isHLlike = u => u === 'HL' || u === 'IX' || u === 'IY';
    const bad = () => { throw new AsmError('invalid operands for ' + mn); };
    const [a, b] = ops;
    const n = ops.length;

    if (mn in SIMPLE) { if (n) bad(); return SIMPLE[mn].slice(); }

    switch (mn) {
      case 'LD': {
        if (n !== 2) bad();
        if (a.t === 'r8' && b.t === 'r8') {
          if (a.r === 6 && b.r === 6) bad();
          const memIdx = (a.r === 6 && a.idx) ? a.idx : (b.r === 6 && b.idx) ? b.idx : 0;
          let idx = memIdx || a.idx || b.idx;
          if (a.idx && b.idx && a.idx !== b.idx) bad();
          if (memIdx && ((a.r !== 6 && a.idx) || (b.r !== 6 && b.idx))) bad();
          const p = idx === 1 ? [0xdd] : idx === 2 ? [0xfd] : [];
          return [...p, 0x40 | (a.r << 3) | b.r, ...disp(a.r === 6 ? a : b)];
        }
        if (a.t === 'r8' && b.t === 'imm') return [...pre(a), 0x06 | (a.r << 3), ...disp(a), n8(b.e)];
        if (a.t === 'r8' && a.r === 7 && !a.idx) {
          if (b.t === 'ind' && b.u === 'BC') return [0x0a];
          if (b.t === 'ind' && b.u === 'DE') return [0x1a];
          if (b.t === 'mem') return [0x3a, ...n16(b.e)];
          if (b.t === 'ir') return [0xed, b.u === 'I' ? 0x57 : 0x5f];
        }
        if (b.t === 'r8' && b.r === 7 && !b.idx) {
          if (a.t === 'ind' && a.u === 'BC') return [0x02];
          if (a.t === 'ind' && a.u === 'DE') return [0x12];
          if (a.t === 'mem') return [0x32, ...n16(a.e)];
          if (a.t === 'ir') return [0xed, a.u === 'I' ? 0x47 : 0x4f];
        }
        if (a.t === 'rr' && b.t === 'imm') {
          if (a.u === 'IX' || a.u === 'IY') return [...xyPre(a.u), 0x21, ...n16(b.e)];
          if (rp(a.u) === undefined) bad();
          return [0x01 | (rp(a.u) << 4), ...n16(b.e)];
        }
        if (a.t === 'rr' && b.t === 'mem') {
          if (isHLlike(a.u)) return [...xyPre(a.u), 0x2a, ...n16(b.e)];
          if (rp(a.u) === undefined) bad();
          return [0xed, 0x4b | (rp(a.u) << 4), ...n16(b.e)];
        }
        if (a.t === 'mem' && b.t === 'rr') {
          if (isHLlike(b.u)) return [...xyPre(b.u), 0x22, ...n16(a.e)];
          if (rp(b.u) === undefined) bad();
          return [0xed, 0x43 | (rp(b.u) << 4), ...n16(a.e)];
        }
        if (a.t === 'rr' && a.u === 'SP' && b.t === 'rr' && isHLlike(b.u)) return [...xyPre(b.u), 0xf9];
        bad();
      }
      case 'PUSH': case 'POP': {
        if (n !== 1 || a.t !== 'rr') bad();
        const base = mn === 'PUSH' ? 0xc5 : 0xc1;
        if (a.u === 'IX' || a.u === 'IY') return [...xyPre(a.u), base | 0x20];
        const p = { BC: 0, DE: 1, HL: 2, AF: 3 }[a.u]; if (p === undefined) bad();
        return [base | (p << 4)];
      }
      case 'EX': {
        if (n !== 2) bad();
        if (a.t === 'ind' && a.u === 'SP' && b.t === 'rr' && isHLlike(b.u)) return [...xyPre(b.u), 0xe3];
        if (a.t === 'rr' && a.u === 'DE' && b.t === 'rr' && b.u === 'HL') return [0xeb];
        if (a.t === 'rr' && a.u === 'AF' && b.t === 'rr' && b.u === "AF'") return [0x08];
        bad();
      }
      case 'ADD': case 'ADC': case 'SUB': case 'SBC': case 'AND': case 'XOR': case 'OR': case 'CP': {
        const k = ALU[mn];
        if (n === 2 && a.t === 'rr' && isHLlike(a.u) && b.t === 'rr') {
          let bu = b.u; if (bu === a.u) bu = 'HL';
          const p = rp(bu); if (p === undefined || (a.u !== 'HL' && bu === 'HL' && b.u !== a.u)) bad();
          if (mn === 'ADD') return [...xyPre(a.u), 0x09 | (p << 4)];
          if (a.u !== 'HL') bad();
          if (mn === 'ADC') return [0xed, 0x4a | (p << 4)];
          if (mn === 'SBC') return [0xed, 0x42 | (p << 4)];
          bad();
        }
        let src;
        if (n === 2) { if (!(a.t === 'r8' && a.r === 7 && !a.idx)) bad(); src = b; }
        else if (n === 1) src = a; else bad();
        if (src.t === 'r8') return [...pre(src), 0x80 | (k << 3) | src.r, ...disp(src)];
        if (src.t === 'imm') return [0xc6 | (k << 3), n8(src.e)];
        bad();
      }
      case 'INC': case 'DEC': {
        if (n !== 1) bad();
        if (a.t === 'r8') return [...pre(a), (mn === 'INC' ? 0x04 : 0x05) | (a.r << 3), ...disp(a)];
        if (a.t === 'rr') {
          if (a.u === 'IX' || a.u === 'IY') return [...xyPre(a.u), mn === 'INC' ? 0x23 : 0x2b];
          const p = rp(a.u); if (p === undefined) bad();
          return [(mn === 'INC' ? 0x03 : 0x0b) | (p << 4)];
        }
        bad();
      }
      case 'JP': {
        if (n === 1) {
          if (a.t === 'r8' && a.r === 6) { if (a.idx && a.disp !== '0') bad(); return [...pre(a), 0xe9]; }
          if (a.t === 'imm') return [0xc3, ...n16(a.e)];
          bad();
        }
        const c = CC[ops.raw[0].toUpperCase()]; if (c === undefined || b.t !== 'imm') bad();
        return [0xc2 | (c << 3), ...n16(b.e)];
      }
      case 'JR': case 'DJNZ': {
        let op, tgt;
        if (mn === 'DJNZ') { if (n !== 1) bad(); op = 0x10; tgt = a; }
        else if (n === 1) { op = 0x18; tgt = a; }
        else { const c = CC[ops.raw[0].toUpperCase()]; if (c === undefined || c > 3) bad(); op = 0x20 | (c << 3); tgt = b; }
        if (tgt.t !== 'imm') bad();
        const v = ev(tgt.e); const off = v - (ctx.pc + 2);
        if (ctx.pass === 2 && (off < -128 || off > 127)) throw new AsmError('relative jump out of range');
        return [op, off & 255];
      }
      case 'CALL': {
        if (n === 1) { if (a.t !== 'imm') bad(); return [0xcd, ...n16(a.e)]; }
        const c = CC[ops.raw[0].toUpperCase()]; if (c === undefined || b.t !== 'imm') bad();
        return [0xc4 | (c << 3), ...n16(b.e)];
      }
      case 'RET': {
        if (n === 0) return [0xc9];
        const c = CC[ops.raw[0].toUpperCase()]; if (c === undefined) bad();
        return [0xc0 | (c << 3)];
      }
      case 'RST': { if (n !== 1) bad(); const v = ev(a.e); if (v & ~0x38) bad(); return [0xc7 | v]; }
      case 'IM': { if (n !== 1) bad(); const v = ev(a.e); return [0xed, [0x46, 0x56, 0x5e][v]]; }
      case 'IN': {
        if (n !== 2 || a.t !== 'r8' || a.idx || a.r === 6) bad();
        if (b.t === 'mem' && a.r === 7) return [0xdb, n8(b.e)];
        if (b.t === 'indc') return [0xed, 0x40 | (a.r << 3)];
        bad();
      }
      case 'OUT': {
        if (n !== 2) bad();
        if (a.t === 'mem' && b.t === 'r8' && b.r === 7 && !b.idx) return [0xd3, n8(a.e)];
        if (a.t === 'indc' && b.t === 'r8' && !b.idx && b.r !== 6) return [0xed, 0x41 | (b.r << 3)];
        bad();
      }
      case 'BIT': case 'RES': case 'SET': {
        if (n !== 2 || b.t !== 'r8') bad();
        const bitn = ev(a.e); if (bitn < 0 || bitn > 7) throw new AsmError('bit number 0..7');
        const base = { BIT: 0x40, RES: 0x80, SET: 0xc0 }[mn] | (bitn << 3);
        if (b.idx && b.r === 6) return [...pre(b), 0xcb, ...disp(b), base | 6];
        if (b.idx) bad();
        return [0xcb, base | b.r];
      }
    }
    if (mn in ROT) {
      if (n !== 1 || a.t !== 'r8') bad();
      const k = ROT[mn] << 3;
      if (a.idx && a.r === 6) return [...pre(a), 0xcb, ...disp(a), k | 6];
      if (a.idx) bad();
      return [0xcb, k | a.r];
    }
    throw new AsmError('unknown instruction: ' + mn);
  }

  function hex(v, w) { return v.toString(16).toUpperCase().padStart(w, '0'); }

  function assemble(src, opts) {
    opts = opts || {};
    const romSize = opts.romSize || 0x8000;
    const lines = src.split(/\r?\n/);
    const syms = new Map();
    let rom, listing, maxAddr, errors;
    for (let pass = 1; pass <= 2; pass++) {
      rom = new Uint8Array(romSize).fill(0xff);
      listing = []; errors = []; maxAddr = 0;
      let pc = 0, phase = 0;       // phase: logical address - physical address
      for (let ln = 0; ln < lines.length; ln++) {
        const orig = lines[ln];
        let s = stripComment(orig.replace(/AF'/gi, "AF'")).replace(/\s+$/, '');
        const startPc = pc; let bytes = [];
        try {
          let label = null;
          let m = /^\s*([A-Za-z_.][\w.]*):/.exec(s);
          if (m) { label = m[1].toUpperCase(); s = s.slice(m[0].length); }
          else if ((m = /^\s*([A-Za-z_.][\w.]*)\s+EQU\s/i.exec(s))) { label = m[1].toUpperCase(); s = s.slice(m[0].length - 4); }
          s = s.trim();
          const ctx = { pass, pc: (pc + phase) & 0xffff, syms, undef: false };
          let mn = '', rest = '';
          if (s) { const mm = /^(\S+)\s*(.*)$/.exec(s); mn = mm[1].toUpperCase(); rest = mm[2]; }
          if (mn === 'EQU') {
            if (!label) throw new AsmError('EQU without name');
            syms.set(label, evalExpr(rest, ctx));
          } else {
            if (label) {
              if (pass === 1 && syms.has(label)) throw new AsmError('duplicate label: ' + label);
              syms.set(label, (pc + phase) & 0xffff);
            }
            if (mn === 'ORG') { pc = evalExpr(rest, ctx) & 0xffff; phase = 0; }
            else if (mn === 'PHASE') { phase = (evalExpr(rest, ctx) - pc) & 0xffff; }
            else if (mn === 'DEPHASE') { phase = 0; }
            else if (mn === 'END') { break; }
            else if (mn === 'DB' || mn === 'DEFB' || mn === 'DM' || mn === 'DEFM') {
              for (const it of splitOps(rest)) {
                if (it[0] === '"') { const str = it.slice(1, -1); for (let k = 0; k < str.length; k++) bytes.push(str.charCodeAt(k) & 255); }
                else bytes.push(evalExpr(it, ctx) & 255);
              }
            } else if (mn === 'DW' || mn === 'DEFW') {
              for (const it of splitOps(rest)) { const v = evalExpr(it, ctx) & 0xffff; bytes.push(v & 255, v >> 8); }
            } else if (mn === 'DS' || mn === 'DEFS') {
              const parts = splitOps(rest); const cnt = evalExpr(parts[0], ctx);
              const fill = parts[1] ? evalExpr(parts[1], ctx) & 255 : 0;
              for (let k = 0; k < cnt; k++) bytes.push(fill);
            } else if (mn) {
              const raw = splitOps(rest);
              const ops = raw.map(parseOp); ops.raw = raw;
              bytes = encode(mn, ops, ctx);
            }
          }
          for (let k = 0; k < bytes.length; k++) {
            const ad = (pc + k) & 0xffff;
            if (ad >= romSize) throw new AsmError('code outside EPROM area at ' + hex(ad, 4) + 'h');
            rom[ad] = bytes[k];
          }
          pc = (pc + bytes.length) & 0xffff;
          if (bytes.length && pc > maxAddr) maxAddr = pc;
        } catch (e) {
          if (!(e instanceof AsmError)) throw e;
          errors.push({ line: ln + 1, msg: e.message, text: orig });
        }
        if (pass === 2) listing.push({ addr: startPc, bytes, text: orig });
      }
      if (pass === 1 && errors.length) break;
    }
    return { rom, listing, syms, size: maxAddr, errors };
  }

  function formatListing(listing) {
    const out = [];
    for (const l of listing) {
      const b = l.bytes;
      if (!b.length) { out.push('                    ' + l.text); continue; }
      for (let i = 0; i < b.length; i += 4) {
        const chunk = b.slice(i, i + 4).map(x => hex(x, 2)).join(' ');
        out.push(hex((l.addr + i) & 0xffff, 4) + '  ' + chunk.padEnd(12) + '  ' + (i === 0 ? l.text : ''));
        if (i >= 12) { out.push('      ...'); break; }
      }
    }
    return out.join('\n');
  }

  const api = { assemble, formatListing, hex };
  G.PetroAsm = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
