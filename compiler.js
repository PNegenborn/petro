/* PETRO - macro language compiler  (macro source -> Z80 assembly)
 * All values are bytes (0..255). See the MANUAL tab for the language.
 */
(function (G) {
  'use strict';

  const KEYS = { UP: 1, DOWN: 2, LEFT: 4, RIGHT: 8, FIRE: 16, ANY: 31 };
  const RESERVED = new Set(['var', 'const', 'led', 'clear', 'fill', 'decay', 'frame', 'wait', 'waitkey', 'scroll', 'until',
    'effect', 'burst', 'beep', 'goto', 'jmp', 'call', 'gosub', 'ret', 'return', 'if', 'then', 'not', 'for', 'to', 'next',
    'cmp', 'jz', 'jnz', 'jc', 'jnc', 'asm', 'stop', 'end', 'key', 'rnd', 'getled', 'data', 'sin', 'cos', 'store', 'turn', 'tile', 'flames', 'shift', 'textspeed', 'up', 'down', 'left', 'right', 'fire', 'any']);
  const RAM_VARS = 0x8400, RAM_END = 0x9f00;

  class CompileError extends Error { constructor(msg, line) { super(msg); this.line = line; } }

  // ---------- tokenizer ----------
  function tokenize(text, ln) {
    const t = []; let i = 0;
    while (i < text.length) {
      const ch = text[i];
      if (ch === ';') break;
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === '"') {
        const j = text.indexOf('"', i + 1);
        if (j < 0) throw new CompileError('string not closed', ln);
        t.push({ t: 'str', v: text.slice(i + 1, j) }); i = j + 1; continue;
      }
      if (ch === "'" && text[i + 2] === "'") { t.push({ t: 'num', v: text.charCodeAt(i + 1) }); i += 3; continue; }
      if (/[0-9$%]/.test(ch)) {
        let m;
        const rest = text.slice(i);
        if ((m = /^0x[0-9a-f]+/i.exec(rest))) { t.push({ t: 'num', v: parseInt(m[0].slice(2), 16) }); i += m[0].length; continue; }
        if ((m = /^\$[0-9a-f]+/i.exec(rest))) { t.push({ t: 'num', v: parseInt(m[0].slice(1), 16) }); i += m[0].length; continue; }
        if ((m = /^%[01]+/.exec(rest)) && (t.length === 0 || t[t.length - 1].t === 'op')) { t.push({ t: 'num', v: parseInt(m[0].slice(1), 2) }); i += m[0].length; continue; }
        if ((m = /^[0-9]+/.exec(rest))) { t.push({ t: 'num', v: parseInt(m[0], 10) }); i += m[0].length; continue; }
      }
      if (/[A-Za-z_]/.test(ch)) {
        let j = i; while (j < text.length && /\w/.test(text[j])) j++;
        t.push({ t: 'id', v: text.slice(i, j).toLowerCase(), raw: text.slice(i, j) }); i = j; continue;
      }
      const two = text.substr(i, 2);
      if (['<=', '>=', '<>', '!=', '==', '<<', '>>'].includes(two)) { t.push({ t: 'op', v: two }); i += 2; continue; }
      if ('=<>+-*/%&|^()[],:'.includes(ch)) { t.push({ t: 'op', v: ch }); i++; continue; }
      throw new CompileError("unexpected character '" + ch + "'", ln);
    }
    return t;
  }

  class TS {
    constructor(toks, ln) { this.t = toks; this.i = 0; this.ln = ln; }
    peek(o) { return this.t[this.i + (o || 0)]; }
    next() { return this.t[this.i++]; }
    end() { return this.i >= this.t.length; }
    isOp(v) { const k = this.peek(); return k && k.t === 'op' && k.v === v; }
    isId(v) { const k = this.peek(); return k && k.t === 'id' && k.v === v; }
    eatOp(v) { if (!this.isOp(v)) this.err("expected '" + v + "'"); this.i++; }
    eatId(v) { if (!this.isId(v)) this.err("expected '" + v + "'"); this.i++; }
    ident() { const k = this.next(); if (!k || k.t !== 'id') this.err('expected a name'); return k.v; }
    done() { if (!this.end()) this.err("unexpected '" + (this.peek().raw || this.peek().v) + "'"); }
    err(m) { throw new CompileError(m, this.ln); }
  }

  function compile(src) {
    const lines = src.split(/\r?\n/);
    const vars = new Map();      // name -> {addr,size}
    const consts = new Map();
    const tables = new Map();    // name -> values (read only, in the EPROM)
    const labels = new Set();
    const gotos = [];
    let varAddr = RAM_VARS;
    const out = [];
    const strings = [];
    const loops = [];
    let uid = 0;
    const newLabel = () => 'c_' + (uid++);
    const emit = s => out.push('        ' + s);

    // ---- pass 1: declarations and labels ----
    const RAW = /^\s*asm\b/i;
    for (let n = 0; n < lines.length; n++) {
      const ln = n + 1;
      if (RAW.test(lines[n])) continue;
      const toks = tokenize(lines[n], ln);
      if (!toks.length) continue;
      const ts = new TS(toks, ln);
      if (ts.peek().t === 'id' && ts.peek(1) && ts.peek(1).t === 'op' && ts.peek(1).v === ':') {
        const name = ts.next().v;
        if (labels.has(name)) throw new CompileError('label defined twice: ' + name, ln);
        if (RESERVED.has(name)) throw new CompileError("'" + name + "' is a reserved word", ln);
        labels.add(name); ts.next();
        if (ts.end()) continue;
      }
      if (ts.isId('var')) {
        ts.next();
        do {
          const name = ts.ident();
          if (RESERVED.has(name)) ts.err("'" + name + "' is a reserved word");
          if (vars.has(name) || consts.has(name)) ts.err('name declared twice: ' + name);
          let size = 1, arr = false;
          if (ts.isOp('[')) {
            ts.next(); const k = ts.next();
            if (!k || k.t !== 'num' || k.v < 1 || k.v > 256) ts.err('array size must be 1..256');
            size = k.v; arr = true; ts.eatOp(']');
          }
          if (varAddr + size > RAM_END) ts.err('out of variable RAM');
          vars.set(name, { addr: varAddr, size, arr, sym: 'v_' + name });
          varAddr += size;
          if (ts.end()) break;
          ts.eatOp(',');
        } while (true);
      } else if (ts.isId('data')) {
        ts.next();
        const name = ts.ident();
        if (RESERVED.has(name) || vars.has(name) || consts.has(name)) ts.err('bad data name: ' + name);
        ts.eatOp('=');
        let t = tables.get(name);
        if (!t) { t = []; tables.set(name, t); }
        do {
          let neg = false; if (ts.isOp('-')) { ts.next(); neg = true; }
          const k = ts.next();
          if (!k || k.t !== 'num' || k.v > 255) ts.err('data needs numbers 0..255');
          t.push((neg ? -k.v : k.v) & 255);
          if (ts.end()) break;
          ts.eatOp(',');
        } while (!ts.end());
        if (t.length > 256) ts.err('a data table holds at most 256 values');
      } else if (ts.isId('const')) {
        ts.next();
        const name = ts.ident();
        if (RESERVED.has(name) || vars.has(name) || consts.has(name)) ts.err('bad or duplicate const name: ' + name);
        ts.eatOp('=');
        let neg = false; if (ts.isOp('-')) { ts.next(); neg = true; }
        const k = ts.next(); if (!k || k.t !== 'num') ts.err('const needs a number');
        consts.set(name, neg ? -k.v : k.v); ts.done();
      }
    }

    for (const [name, t] of tables) {
      if (vars.has(name)) throw new CompileError('name used for var and data: ' + name, null);
      vars.set(name, { addr: null, size: t.length, arr: true, sym: 'd_' + name, rom: true });
    }

    // ---- operands ----
    function operand(ts) {
      let k = ts.next();
      if (!k) ts.err('value expected');
      if (k.t === 'op' && k.v === '-') { const n = ts.next(); if (!n || n.t !== 'num') ts.err('number expected after -'); return { k: 'num', v: (-n.v) & 255 }; }
      if (k.t === 'num') { if (k.v > 255) ts.err('number too big (max 255): ' + k.v); return { k: 'num', v: k.v & 255 }; }
      if (k.t !== 'id') ts.err('value expected');
      if (consts.has(k.v)) return { k: 'num', v: consts.get(k.v) & 255 };
      if (k.v.toUpperCase() in KEYS && !vars.has(k.v)) return { k: 'num', v: KEYS[k.v.toUpperCase()] };
      const v = vars.get(k.v);
      if (!v) ts.err('unknown variable: ' + k.raw);
      if (ts.isOp('[')) {
        if (!v.arr) ts.err(k.raw + ' is not an array');
        ts.next();
        const ix = operand(ts);
        ts.eatOp(']');
        if (ix.k === 'arr') ts.err('nested array index not allowed');
        if (ix.k === 'num' && ix.v >= v.size) ts.err('index ' + ix.v + ' outside ' + k.raw + '[' + v.size + ']');
        return { k: 'arr', sym: v.sym, size: v.size, ix, rom: !!v.rom };
      }
      if (v.arr) ts.err(k.raw + ' is an array, use ' + k.raw + '[index]');
      return { k: 'var', sym: v.sym };
    }
    function indexToHL(o) {
      emit('LD A,(' + o.ix.sym + ')'); emit('LD E,A'); emit('LD D,0');
      emit('LD HL,' + o.sym); emit('ADD HL,DE');
    }
    function loadA(o) {
      if (o.k === 'num') emit('LD A,' + o.v);
      else if (o.k === 'var') emit('LD A,(' + o.sym + ')');
      else if (o.ix.k === 'num') emit('LD A,(' + o.sym + '+' + o.ix.v + ')');
      else { indexToHL(o); emit('LD A,(HL)'); }
    }
    function storeA(o) {
      if (o.rom) throw new CompileError('data tables are read only', null);
      if (o.k === 'var') emit('LD (' + o.sym + '),A');
      else if (o.k === 'arr' && o.ix.k === 'num') emit('LD (' + o.sym + '+' + o.ix.v + '),A');
      else if (o.k === 'arr') { emit('LD C,A'); indexToHL(o); emit('LD (HL),C'); }
      else throw new Error('cannot store');
    }
    function keyArg(ts) {
      ts.eatOp('(');
      const k = ts.next();
      let mask;
      if (k && k.t === 'id' && k.v.toUpperCase() in KEYS) mask = KEYS[k.v.toUpperCase()];
      else if (k && k.t === 'num') mask = k.v & 31;
      else if (k && k.t === 'id' && consts.has(k.v)) mask = consts.get(k.v) & 31;
      else ts.err('key name expected: UP DOWN LEFT RIGHT FIRE ANY');
      ts.eatOp(')');
      return mask;
    }
    function keyName(ts) {
      const k = ts.next();
      if (k && k.t === 'id' && k.v.toUpperCase() in KEYS) return KEYS[k.v.toUpperCase()];
      ts.err('key name expected: UP DOWN LEFT RIGHT FIRE ANY');
    }
    function labelRef(ts) {
      const k = ts.next(); if (!k || k.t !== 'id') ts.err('label expected');
      gotos.push({ name: k.v, ln: ts.ln }); return 'u_' + k.v;
    }
    function addString(s) {
      if (s.length > 38) throw new CompileError('text too long (max 38 characters)', null);
      const name = 'str_' + strings.length;
      strings.push({ name, s: s.toUpperCase() });
      return name;
    }

    // ---- conditions ----
    const REL = { '=': '=', '==': '=', '<>': '<>', '!=': '<>', '<': '<', '>': '>', '<=': '<=', '>=': '>=' };
    const NEG = { '=': '<>', '<>': '=', '<': '>=', '>=': '<', '>': '<=', '<=': '>' };
    function condition(ts) {
      let not = false;
      if (ts.isId('not')) { ts.next(); not = true; }
      if (ts.isId('key')) { ts.next(); return { key: keyArg(ts), not }; }
      if (not) ts.err("'not' only works with key()");
      const a = operand(ts);
      const op = ts.next();
      if (!op || op.t !== 'op' || !REL[op.v]) ts.err('comparison expected (= <> < > <= >=)');
      const b = operand(ts);
      return { a, op: REL[op.v], b };
    }
    function negate(c) { return c.key ? { key: c.key, not: !c.not } : { a: c.a, op: NEG[c.op], b: c.b }; }
    function jumpIf(c, target) {
      if (c.key) {
        emit('IN A,(00h)'); emit('AND ' + c.key);
        emit('JP ' + (c.not ? 'Z' : 'NZ') + ',' + target); return;
      }
      let { a, op, b } = c;
      if (op === '>' || op === '<=') { const t = a; a = b; b = t; op = op === '>' ? '<' : '>='; }
      if (b.k === 'num') { loadA(a); emit('CP ' + b.v); }
      else { loadA(b); emit('LD B,A'); loadA(a); emit('CP B'); }
      const cc = { '=': 'Z', '<>': 'NZ', '<': 'C', '>=': 'NC' }[op];
      emit('JP ' + cc + ',' + target);
    }

    // ---- expressions for assignment ----
    function assignExpr(ts, dst) {
      if (ts.isId('key')) { ts.next(); const m = keyArg(ts); emit('LD A,' + m); emit('CALL fw_key'); return; }
      if (ts.isId('sin') || ts.isId('cos')) {
        const fn = ts.next().v; ts.eatOp('('); const o = operand(ts); ts.eatOp(')');
        loadA(o); if (fn === 'cos') emit('ADD A,64'); emit('CALL fw_sin'); return;
      }
      if (ts.isId('rnd')) { ts.next(); ts.eatOp('('); const o = operand(ts); ts.eatOp(')'); loadA(o); emit('CALL fw_rnd'); return; }
      if (ts.isId('getled')) {
        ts.next(); ts.eatOp('('); const x = operand(ts); ts.eatOp(','); const y = operand(ts); ts.eatOp(')');
        loadA(y); emit('LD C,A'); loadA(x); emit('LD B,A'); emit('CALL fw_getled'); return;
      }
      const a = operand(ts);
      if (ts.end()) { loadA(a); return; }
      const opk = ts.next();
      const OPS = ['+', '-', '*', '/', '%', '&', '|', '^', '<<', '>>'];
      if (opk.t !== 'op' || !OPS.includes(opk.v)) ts.err('operator expected (+ - * / % & | ^ << >>)');
      const op = opk.v;
      const b = operand(ts);
      if (b.k === 'num') {
        loadA(a);
        const n = b.v;
        switch (op) {
          case '+': if (n === 1) emit('INC A'); else if (n) emit('ADD A,' + n); break;
          case '-': if (n === 1) emit('DEC A'); else if (n) emit('SUB ' + n); break;
          case '&': emit('AND ' + n); break;
          case '|': emit('OR ' + n); break;
          case '^': emit('XOR ' + n); break;
          case '<<': if (n >= 8) emit('XOR A'); else for (let k = 0; k < n; k++) emit('ADD A,A'); break;
          case '>>': if (n >= 8) emit('XOR A'); else for (let k = 0; k < n; k++) emit('SRL A'); break;
          case '*': emit('LD B,' + n); emit('CALL fw_mul'); break;
          case '/': emit('LD B,' + n); emit('CALL fw_div'); break;
          case '%': emit('LD B,' + n); emit('CALL fw_div'); emit('LD A,C'); break;
        }
      } else {
        loadA(b); emit('LD B,A'); loadA(a);
        switch (op) {
          case '+': emit('ADD A,B'); break; case '-': emit('SUB B'); break;
          case '&': emit('AND B'); break; case '|': emit('OR B'); break; case '^': emit('XOR B'); break;
          case '<<': emit('CALL fw_shl'); break; case '>>': emit('CALL fw_shr'); break;
          case '*': emit('CALL fw_mul'); break; case '/': emit('CALL fw_div'); break;
          case '%': emit('CALL fw_div'); emit('LD A,C'); break;
        }
      }
    }

    // ---- statements ----
    function statement(ts, rawLine) {
      const k = ts.peek();
      if (k.t !== 'id') ts.err('statement expected');
      const w = k.v;
      switch (w) {
        case 'var': case 'const': case 'data': return;   // handled in pass 1
        case 'store': ts.next(); ts.done(); emit('CALL fw_store'); return;
        case 'turn': case 'tile': {
          ts.next(); const a = operand(ts); ts.eatOp(','); const z = operand(ts); ts.done();
          loadA(z); emit('LD B,A'); emit('LD C,' + (w === 'tile' ? 1 : 0)); loadA(a); emit('CALL fw_turn'); return;
        }
        case 'flames': { ts.next(); const v = operand(ts); ts.done(); loadA(v); emit('CALL fw_fire'); return; }
        case 'shift': {
          ts.next(); const m = keyName(ts); ts.done();
          if (![1, 2, 4, 8].includes(m)) ts.err('shift UP, DOWN, LEFT or RIGHT');
          emit('LD A,' + m); emit('CALL fw_shift'); return;
        }
        case 'led': {
          ts.next(); const x = operand(ts); ts.eatOp(','); const y = operand(ts); ts.eatOp(','); const v = operand(ts); ts.done();
          loadA(y); emit('LD C,A'); loadA(x); emit('LD B,A'); loadA(v); emit('CALL fw_led'); return;
        }
        case 'clear': ts.next(); ts.done(); emit('CALL fw_clear'); return;
        case 'fill': { ts.next(); const v = operand(ts); ts.done(); loadA(v); emit('CALL fw_fill'); return; }
        case 'decay': { ts.next(); const v = operand(ts); ts.done(); loadA(v); emit('CALL fw_decay'); return; }
        case 'frame': case 'wait': {
          ts.next();
          if (ts.end()) { emit('LD B,1'); }
          else { const v = operand(ts); ts.done(); if (v.k === 'num' && v.v === 0) return; loadA(v); emit('OR A'); const s = newLabel(); emit('JR Z,' + s); emit('LD B,A'); emit('CALL fw_wait'); out.push(s + ':'); return; }
          emit('CALL fw_wait'); return;
        }
        case 'waitkey': {
          ts.next(); const m = ts.end() ? 0 : keyName(ts); ts.done();
          emit('LD A,' + m); emit('CALL fw_waitkey'); return;
        }
        case 'textspeed': { // text scroll speed in frames per pixel
          ts.next(); const v = operand(ts); ts.done(); loadA(v); emit('LD (SSPEED),A'); return;
        }
        case 'scroll': {
          ts.next();
          const parts = [];
          do {
            const p = ts.peek();
            if (p && p.t === 'str') { ts.next(); parts.push({ s: p.v }); }
            else parts.push({ o: operand(ts) });
            if (ts.isOp(',')) { ts.next(); continue; }
            break;
          } while (true);
          let mask = 0;
          if (ts.isId('until')) { ts.next(); mask = keyName(ts); }
          ts.done();
          if (parts.length === 1 && parts[0].s !== undefined) {
            emit('LD HL,' + addString(parts[0].s));
          } else {
            emit('CALL fw_sclr');
            for (const p of parts) {
              if (p.s !== undefined) { emit('LD HL,' + addString(p.s)); emit('CALL fw_scat'); }
              else { loadA(p.o); emit('CALL fw_snum'); }
            }
            emit('LD HL,TBUF');
          }
          emit('LD A,' + mask); emit('CALL fw_scroll'); return;
        }
        case 'effect': {
          ts.next(); const e = ts.ident(); ts.done();
          if (e === 'boxout') emit('CALL fw_boxout');
          else if (e === 'boxin') emit('CALL fw_boxin');
          else ts.err('unknown effect (boxout, boxin)');
          return;
        }
        case 'burst': {
          ts.next(); const x = operand(ts); ts.eatOp(','); const y = operand(ts); ts.done();
          loadA(y); emit('LD C,A'); loadA(x); emit('LD B,A'); emit('CALL fw_burst'); return;
        }
        case 'beep': {
          ts.next(); const p = operand(ts); let l = { k: 'num', v: 5 };
          if (ts.isOp(',')) { ts.next(); l = operand(ts); } ts.done();
          loadA(l); emit('LD B,A'); loadA(p); emit('CALL fw_beep'); return;
        }
        case 'goto': case 'jmp': { ts.next(); const l = labelRef(ts); ts.done(); emit('JP ' + l); return; }
        case 'call': case 'gosub': { ts.next(); const l = labelRef(ts); ts.done(); emit('CALL ' + l); return; }
        case 'ret': case 'return': ts.next(); ts.done(); emit('RET'); return;
        case 'stop': case 'end': ts.next(); ts.done(); emit('JP fw_stop'); return;
        case 'cmp': {
          ts.next(); const a = operand(ts); ts.eatOp(','); const b = operand(ts); ts.done();
          if (b.k === 'num') { loadA(a); emit('CP ' + b.v); } else { loadA(b); emit('LD B,A'); loadA(a); emit('CP B'); }
          return;
        }
        case 'jz': case 'jnz': case 'jc': case 'jnc': {
          ts.next(); const l = labelRef(ts); ts.done();
          emit('JP ' + { jz: 'Z', jnz: 'NZ', jc: 'C', jnc: 'NC' }[w] + ',' + l); return;
        }
        case 'asm': {
          const m = /^\s*(?:\w+:\s*)?asm\b(.*)$/i.exec(rawLine.replace(/;.*$/, ''));
          if (!m) ts.err("'asm' must be at the start of a line");
          emit(m[1].replace(/^\s+/, '')); return;
        }
        case 'if': {
          ts.next();
          const c = condition(ts);
          if (ts.isId('goto')) { ts.next(); const l = labelRef(ts); ts.done(); jumpIf(c, l); return; }
          ts.eatId('then');
          if (ts.end()) ts.err('statement expected after then');
          const skip = newLabel();
          jumpIf(negate(c), skip);
          statement(ts, rawLine);
          out.push(skip + ':');
          return;
        }
        case 'for': {
          ts.next(); const name = ts.ident();
          const v = vars.get(name); if (!v || v.arr) ts.err('for needs a simple variable');
          ts.eatOp('='); const from = operand(ts); ts.eatId('to'); const to = operand(ts); ts.done();
          const top = newLabel(), exit = newLabel();
          loadA(to); emit('LD B,A'); loadA(from); emit('LD (' + v.sym + '),A');
          emit('CP B'); emit('JR Z,' + top); emit('JP NC,' + exit);    // start > end: skip the loop
          out.push(top + ':');
          loops.push({ v, to, top, exit, ln: ts.ln });
          return;
        }
        case 'next': {
          ts.next(); const L = loops.pop(); if (!L) ts.err("'next' without 'for'");
          if (!ts.end()) { const n = ts.ident(); if ('v_' + n !== L.v.sym) ts.err("'next " + n + "' does not match 'for " + L.v.sym.slice(2) + "'"); }
          ts.done();
          loadA(L.to); emit('LD B,A'); emit('LD A,(' + L.v.sym + ')'); emit('CP B'); emit('JP Z,' + L.exit);
          emit('INC A'); emit('LD (' + L.v.sym + '),A'); emit('JP ' + L.top);
          out.push(L.exit + ':');
          return;
        }
      }
      // assignment
      if (vars.has(w)) {
        const dst = operand(ts);
        ts.eatOp('=');
        assignExpr(ts, dst);
        ts.done();
        storeA(dst);
        return;
      }
      if (consts.has(w)) ts.err('cannot assign to a const: ' + k.raw);
      ts.err('unknown statement or variable: ' + k.raw);
    }

    // ---- pass 2: code ----
    out.push('user_main:');
    for (let n = 0; n < lines.length; n++) {
      const ln = n + 1;
      if (RAW.test(lines[n])) { out.push('        ' + lines[n].replace(/^\s*asm\b\s?/i, '')); continue; }
      const toks = tokenize(lines[n], ln);
      if (!toks.length) continue;
      const ts = new TS(toks, ln);
      const code = lines[n].replace(/;.*$/, '').trim();
      if (ts.peek().t === 'id' && ts.peek(1) && ts.peek(1).t === 'op' && ts.peek(1).v === ':') {
        out.push('u_' + ts.next().v + ':'); ts.next();
        if (ts.end()) continue;
      }
      if (ts.isId('var') || ts.isId('const') || ts.isId('data')) continue;
      out.push('; ' + String(ln).padStart(4) + ': ' + code);
      try { statement(ts, lines[n]); }
      catch (e) { if (e instanceof CompileError && e.line == null) e.line = ln; throw e; }
    }
    if (loops.length) throw new CompileError("'for' without 'next'", loops[loops.length - 1].ln);
    for (const g of gotos) if (!labels.has(g.name)) throw new CompileError('unknown label: ' + g.name, g.ln);
    emit('RET');

    out.push('', '; ---- text ----');
    for (const s of strings) {
      const codes = [...s.s].map(c => c.charCodeAt(0) & 255);
      out.push(s.name + ':  DB ' + codes.concat([0]).join(',') + '   ; "' + s.s.replace(/;/g, ',') + '"');
    }
    if (tables.size) out.push('', '; ---- data tables ----');
    for (const [name, t] of tables) {
      out.push('d_' + name + ':');
      for (let i = 0; i < t.length; i += 16) out.push('        DB ' + t.slice(i, i + 16).join(','));
    }
    out.push('', '; ---- variables ----');
    for (const [name, v] of vars) if (!v.rom) out.push(v.sym.padEnd(14) + ' EQU ' + v.addr.toString(16).toUpperCase().padStart(4, '0') + 'h' + (v.arr ? '   ; [' + v.size + ']' : ''));

    return { asm: out.join('\n'), vars, varBytes: varAddr - RAM_VARS };
  }

  function build(src) {
    const c = compile(src);
    const full = G.PetroFirmware.source() + '\n' + c.asm + '\n';
    const r = G.PetroAsm.assemble(full);
    if (r.errors.length) {
      const e = r.errors[0];
      const err = new CompileError('assembler: ' + e.msg + '  [' + e.text.trim() + ']', null);
      err.asmLine = e.line; throw err;
    }
    return { rom: r.rom, size: r.size, listing: r.listing, syms: r.syms, asm: c.asm, vars: c.vars, varBytes: c.varBytes, full };
  }

  const api = { compile, build, CompileError, KEYS };
  G.PetroCompiler = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
