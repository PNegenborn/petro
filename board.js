/* PETRO - realistic board renderer (canvas 2D) */
(function (G) {
  'use strict';
  const W = 780, H = 820;
  const MX = 50, MY = 72, P = 26;
  const ledX = i => MX + 13 + i * P, ledY = j => MY + 13 + j * P;

  // keys: bit, centre, size, kind
  const KEYDEFS = [
    { bit: 16, cx: 125, cy: 640, s: 66, kind: 'fire', label: 'SW5' },
    { bit: 1, cx: 345, cy: 570, s: 54, kind: 'dir', dir: 'up', label: 'SW1' },
    { bit: 2, cx: 345, cy: 710, s: 54, kind: 'dir', dir: 'down', label: 'SW2' },
    { bit: 4, cx: 275, cy: 640, s: 54, kind: 'dir', dir: 'left', label: 'SW3' },
    { bit: 8, cx: 415, cy: 640, s: 54, kind: 'dir', dir: 'right', label: 'SW4' }
  ];
  const RESET_BTN = { x: 598, y: 546, w: 28, h: 28 };
  const EPROM = { x: 596, y: 84, w: 56, pins: 28 };

  // deterministic random for the static artwork
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function mk(w, h, scale) {
    const c = document.createElement('canvas'); c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale);
    const g = c.getContext('2d'); g.setTransform(scale, 0, 0, scale, 0, 0); return [c, g];
  }

  // ---------------- sprites ----------------
  function ledOffSprite(scale, green) {
    const [c, g] = mk(32, 32, scale); const x = 16, y = 16;
    let gr = g.createRadialGradient(x + 2, y + 3, 4, x + 2, y + 3, 14);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x + 2, y + 3, 14, 0, 7); g.fill();
    // flange
    g.fillStyle = green ? '#0b2410' : '#2a0706';
    g.beginPath(); g.arc(x, y, 10.6, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 0.8; g.stroke();
    // dome
    gr = g.createRadialGradient(x - 3, y - 3, 1, x, y, 9.4);
    if (green) { gr.addColorStop(0, '#2f6a35'); gr.addColorStop(0.55, '#123d18'); gr.addColorStop(1, '#06200a'); }
    else { gr.addColorStop(0, '#7a2a22'); gr.addColorStop(0.55, '#481210'); gr.addColorStop(1, '#260504'); }
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, 9.4, 0, 7); g.fill();
    // reflector cup + die
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; g.beginPath(); g.arc(x, y + 0.5, 3.6, 0, 7); g.stroke();
    g.fillStyle = 'rgba(30,20,10,0.5)'; g.fillRect(x - 0.8, y - 0.3, 1.6, 1.6);
    highlight(g, x, y, 0.42);
    return c;
  }
  function highlight(g, x, y, a) {
    const gr = g.createRadialGradient(x - 3.6, y - 4, 0, x - 3.6, y - 4, 4.2);
    gr.addColorStop(0, 'rgba(255,255,255,' + a + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x - 3.6, y - 4, 4.2, 3, -0.6, 0, 7); g.fill();
  }
  function ledOnSprite(scale, green) {
    const [c, g] = mk(32, 32, scale); const x = 16, y = 16;
    const gr = g.createRadialGradient(x, y + 0.5, 0, x, y, 9.6);
    if (green) { gr.addColorStop(0, '#f4fff0'); gr.addColorStop(0.22, '#a8ff9c'); gr.addColorStop(0.55, '#2ee84a'); gr.addColorStop(1, '#0a8a1c'); }
    else { gr.addColorStop(0, '#fff2e6'); gr.addColorStop(0.22, '#ff8a6a'); gr.addColorStop(0.55, '#ff2414'); gr.addColorStop(1, '#b30800'); }
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, 9.5, 0, 7); g.fill();
    highlight(g, x, y, 0.55);
    return c;
  }
  function glowSprite(scale, green) {
    const [c, g] = mk(96, 96, scale); const x = 48, y = 48;
    const gr = g.createRadialGradient(x, y, 0, x, y, 48);
    if (green) { gr.addColorStop(0, 'rgba(110,255,120,0.75)'); gr.addColorStop(0.16, 'rgba(40,235,70,0.32)'); gr.addColorStop(0.42, 'rgba(10,190,40,0.08)'); gr.addColorStop(1, 'rgba(0,150,30,0)'); }
    else { gr.addColorStop(0, 'rgba(255,70,40,0.85)'); gr.addColorStop(0.16, 'rgba(255,20,0,0.40)'); gr.addColorStop(0.42, 'rgba(200,0,0,0.10)'); gr.addColorStop(1, 'rgba(160,0,0,0)'); }
    g.fillStyle = gr; g.fillRect(0, 0, 96, 96);
    return c;
  }

  // ---------------- static board ----------------
  function silk(g, text, x, y, size, align, rot) {
    g.save(); g.translate(x, y); if (rot) g.rotate(rot);
    g.font = 'bold ' + (size || 11) + 'px "Courier New", monospace';
    g.textAlign = align || 'left'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(236,240,226,0.86)'; g.fillText(text, 0, 0); g.restore();
  }
  function trace(g, pts, w) {
    g.strokeStyle = 'rgba(70,170,100,0.30)'; g.lineWidth = w || 2; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke();
  }
  function via(g, x, y) {
    g.fillStyle = '#b89a4a'; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill();
    g.fillStyle = '#1b2a1f'; g.beginPath(); g.arc(x, y, 1.1, 0, 7); g.fill();
  }
  function pad(g, x, y, r) {
    const gr = g.createRadialGradient(x - 1, y - 1, 0, x, y, r);
    gr.addColorStop(0, '#f2f2f2'); gr.addColorStop(0.6, '#b9b9b9'); gr.addColorStop(1, '#7d7d7d');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }

  function dip(g, x, y, pins, w, lines, kind) {
    const n = pins / 2, h = n * 10 + 6;
    for (let k = 0; k < n; k++) {
      const py = y + 8 + k * 10;
      pad(g, x - 9, py, 3.2); pad(g, x + w + 9, py, 3.2);
      for (const px of [x - 7, x + w]) {
        const gr = g.createLinearGradient(0, py - 2, 0, py + 2);
        gr.addColorStop(0, '#e8e8e8'); gr.addColorStop(1, '#8a8a8a');
        g.fillStyle = gr; g.fillRect(px, py - 2, 7, 4);
      }
    }
    g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 8; g.shadowOffsetX = 3; g.shadowOffsetY = 4;
    const gr = g.createLinearGradient(x, 0, x + w, 0);
    if (kind === 'eprom') { gr.addColorStop(0, '#3a3532'); gr.addColorStop(0.5, '#4a4540'); gr.addColorStop(1, '#2d2926'); }
    else { gr.addColorStop(0, '#262626'); gr.addColorStop(0.5, '#1e1e1e'); gr.addColorStop(1, '#151515'); }
    g.fillStyle = gr; rr(g, x, y, w, h, 3); g.fill(); g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 1; rr(g, x + 0.5, y + 0.5, w - 1, h - 1, 3); g.stroke();
    // notch + pin 1 dimple
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.arc(x + w / 2, y, 5, 0, Math.PI); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.arc(x + 8, y + 9, 2.5, 0, 7); g.fill();
    // text along the body
    g.save(); g.translate(x + w / 2, y + h / 2 + (kind === 'eprom' ? 18 : 0)); g.rotate(-Math.PI / 2);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (kind !== 'eprom') lines.forEach((t, i) => {
      g.font = (i === 0 ? 'bold 11px' : '9px') + ' Arial, sans-serif';
      g.fillStyle = i === 0 ? 'rgba(225,225,225,0.85)' : 'rgba(200,200,200,0.6)';
      g.fillText(t, 0, (i - (lines.length - 1) / 2) * 13);
    });
    g.restore();
    return h;
  }

  function epromWindow(g, x, y, w) {
    const cx = x + w / 2, cy = y + 34;
    g.fillStyle = '#8a7a52'; rr(g, cx - 15, cy - 15, 30, 30, 5); g.fill();
    const gr = g.createLinearGradient(cx - 13, cy - 13, cx + 13, cy + 13);
    gr.addColorStop(0, '#6d7a84'); gr.addColorStop(0.5, '#2e3740'); gr.addColorStop(1, '#55616b');
    g.fillStyle = gr; rr(g, cx - 12, cy - 12, 24, 24, 4); g.fill();
    // die
    g.fillStyle = '#b08d3a'; g.fillRect(cx - 6, cy - 6, 12, 12);
    g.strokeStyle = 'rgba(90,60,10,0.8)'; g.lineWidth = 0.5;
    for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(cx - 6, cy - 6 + i * 2); g.lineTo(cx + 6, cy - 6 + i * 2); g.stroke(); }
    g.strokeStyle = 'rgba(220,220,220,0.5)';
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(cx - 6 + i * 4, cy - 6); g.lineTo(cx - 10 + i * 6, cy - 11); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.ellipse(cx - 5, cy - 6, 5, 2, -0.6, 0, 7); g.fill();
    // paper label
    g.save(); g.translate(cx, y + 100); g.rotate(-0.04);
    g.fillStyle = '#efe6cc'; g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 3; g.fillRect(-24, -34, 48, 68); g.shadowBlur = 0;
    g.strokeStyle = 'rgba(120,90,40,0.25)'; g.strokeRect(-24, -34, 48, 68);
    g.rotate(-Math.PI / 2); g.fillStyle = '#1f3a8a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic bold 13px "Comic Sans MS", "Segoe Print", cursive'; g.fillText('PETRO', 0, -9);
    g.font = 'italic 10px "Comic Sans MS", "Segoe Print", cursive'; g.fillText('v1.1  P+R', 0, 7);
    g.restore();
    return { cx, cy };
  }

  function drawStatic(g) {
    seed = 1234567;
    // board with shadow
    g.save(); g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 30; g.shadowOffsetX = 8; g.shadowOffsetY = 14;
    g.fillStyle = '#0d4528'; rr(g, 10, 10, W - 20, H - 20, 16); g.fill(); g.restore();
    let gr = g.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, '#13552f'); gr.addColorStop(0.5, '#0e4626'); gr.addColorStop(1, '#0b3a20');
    g.fillStyle = gr; rr(g, 10, 10, W - 20, H - 20, 16); g.fill();
    g.save(); rr(g, 10, 10, W - 20, H - 20, 16); g.clip();
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)';
      g.fillRect(10 + rnd() * (W - 20), 10 + rnd() * (H - 20), 1.4, 1.4);
    }
    // sheen
    gr = g.createLinearGradient(0, 0, W, H * 0.7);
    gr.addColorStop(0, 'rgba(255,255,255,0.07)'); gr.addColorStop(0.4, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0.03)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.restore();
    g.strokeStyle = 'rgba(200,180,110,0.35)'; g.lineWidth = 1.5; rr(g, 11, 11, W - 22, H - 22, 15); g.stroke();

    // ---- traces ----
    for (let j = 0; j < 16; j++) trace(g, [[ledX(0) - 11, ledY(j) + 11], [ledX(15) + 11, ledY(j) + 11], [484, ledY(j) + 11], [490, ledY(j) + 4]], 1.6);
    for (let i = 0; i < 16; i++) trace(g, [[ledX(i) + 11, ledY(0) - 11], [ledX(i) + 11, ledY(15) + 11], [ledX(i) + 11, 488 + (i % 4) * 2]], 1.6);
    for (let j = 0; j < 16; j++) { via(g, 490, ledY(j) + 4); trace(g, [[490, ledY(j) + 4], [494, ledY(j) + 4]], 1.6); }
    // bus z80 -> eprom -> ram
    for (let k = 0; k < 14; k++) {
      const y = 92 + k * 10;
      trace(g, [[561 + 12, y], [584, y]], 2);
      trace(g, [[652 + 12, y], [675, y]], 2);
    }
    for (let k = 0; k < 8; k++) {
      trace(g, [[505 - 12, 230 + k * 10], [497 - k * 0, 230 + k * 10], [497, 352 + k * 2]], 1.4);
    }
    // driver chips to the matrix
    for (let k = 0; k < 8; k++) {
      trace(g, [[505 + k * 58 / 4 + 8, 352], [505 + k * 58 / 4 + 8, 340], [620 + k * 5, 340], [620 + k * 5, 336]], 1.5);
    }
    // keys wiring
    for (const k of KEYDEFS) trace(g, [[k.cx + k.s / 2 + 2, k.cy + k.s / 2 - 6], [k.cx + k.s / 2 + 10, k.cy + k.s / 2 + 14], [470, k.cy + k.s / 2 + 14], [470, 770], [560, 770]], 2);
    trace(g, [[488, 770], [488, 520], [560, 520]], 2.4);
    trace(g, [[700, 760], [700, 620], [742, 600], [742, 300], [720, 300]], 3.2);
    trace(g, [[560, 720], [560, 650], [640, 650]], 3.2);
    for (let i = 0; i < 30; i++) via(g, 480 + rnd() * 270, 300 + rnd() * 480);

    // ---- mounting holes ----
    for (const [x, y] of [[30, 30], [W - 30, 30], [30, H - 30], [W - 30, H - 30]]) {
      gr = g.createRadialGradient(x, y, 4, x, y, 10);
      gr.addColorStop(0, '#d8be6a'); gr.addColorStop(1, '#8c742c');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill();
      g.fillStyle = '#0a0a0a'; g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.fill();
    }

    // ---- silkscreen ----
    silk(g, 'PETRO', 50, 40, 22);
    silk(g, '16x16 LED GAME BOARD', 140, 42, 12);
    silk(g, 'Z80 @ 4.000 MHz', 745, 42, 11, 'right');
    g.strokeStyle = 'rgba(236,240,226,0.6)'; g.lineWidth = 1.2; g.strokeRect(44, 66, 432, 416);
    for (let i = 0; i < 16; i++) { silk(g, String(i).padStart(2, '0'), ledX(i), 61, 7, 'center'); }
    silk(g, 'D1', 40, 82, 8, 'right'); silk(g, 'D256', 40, 476, 8, 'right');
    silk(g, 'ROW 15 = PLAYER (GREEN)', 260, 492, 8, 'center');
    silk(g, '(c) 2026 PETER NEGENBORN & ROBIN VAN DEN IJSSEL', 40, 784, 10);
    silk(g, 'REV 1.1  MADE IN HOLLAND', 40, 798, 8);
    // LED footprints
    g.strokeStyle = 'rgba(236,240,226,0.32)'; g.lineWidth = 1;
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
      g.beginPath(); g.arc(ledX(i), ledY(j), 11.8, 0.35, Math.PI * 2 - 0.35); g.stroke();
    }

    // ---- chips ----
    dip(g, 505, 84, 40, 56, ['Z84C0004PEC', 'Zilog Z80 CPU', '9214'], 'z80');
    silk(g, 'IC1', 533, 300 - 4, 9, 'center');
    dip(g, EPROM.x, EPROM.y, 28, EPROM.w, ['27C256-15', 'EPROM'], 'eprom');
    const win = epromWindow(g, EPROM.x, EPROM.y, EPROM.w); EPROM.cx = win.cx; EPROM.cy = win.cy;
    silk(g, 'IC2', 624, 238, 9, 'center');
    dip(g, 687, 84, 28, 56, ['KM62256CLP', '32K SRAM'], 'ram');
    silk(g, 'IC3', 715, 238, 9, 'center');
    dip(g, 604, 250, 16, 40, ['74HC138', 'DECODER'], 'ttl');
    dip(g, 695, 250, 16, 40, ['74HC540', 'KEYS'], 'ttl');
    // crystal
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 5; g.shadowOffsetY = 3;
    gr = g.createLinearGradient(0, 300, 0, 322); gr.addColorStop(0, '#f2f2f2'); gr.addColorStop(0.5, '#a5a5a5'); gr.addColorStop(1, '#d8d8d8');
    g.fillStyle = gr; rr(g, 506, 302, 56, 20, 10); g.fill(); g.restore();
    g.fillStyle = '#333'; g.font = 'bold 9px Arial'; g.textAlign = 'center'; g.fillText('4.000', 534, 315);
    silk(g, 'X1', 572, 312, 9);
    // drivers
    dip(g, 505, 352, 18, 38, ['ULN2803A'], 'ttl');
    dip(g, 563, 352, 18, 38, ['ULN2803A'], 'ttl');
    dip(g, 621, 352, 16, 38, ['74HC595'], 'ttl');
    dip(g, 679, 352, 16, 38, ['74HC595'], 'ttl');
    silk(g, 'ROW DRIVERS', 553, 465, 8, 'center'); silk(g, 'COLUMN PWM', 683, 465, 8, 'center');
    // decoupling caps
    for (const [x, y] of [[575, 82], [666, 82], [757, 120], [575, 330], [740, 352]]) ceramic(g, x, y);
    // resistor network
    g.fillStyle = '#d9cfa8'; rr(g, 740, 380, 14, 70, 3); g.fill();
    g.fillStyle = '#333'; g.save(); g.translate(747, 415); g.rotate(-Math.PI / 2); g.font = 'bold 7px Arial'; g.textAlign = 'center'; g.fillText('8x 330R', 0, 3); g.restore();

    // ---- key housings ----
    for (const k of KEYDEFS) {
      const hs = k.s / 2 + 7;
      g.save(); g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 10; g.shadowOffsetX = 3; g.shadowOffsetY = 5;
      gr = g.createLinearGradient(0, k.cy - hs, 0, k.cy + hs); gr.addColorStop(0, '#2b2b2b'); gr.addColorStop(1, '#0c0c0c');
      g.fillStyle = gr; rr(g, k.cx - hs, k.cy - hs, hs * 2, hs * 2, 6); g.fill(); g.restore();
      g.fillStyle = '#050505'; rr(g, k.cx - k.s / 2 - 2, k.cy - k.s / 2 - 2, k.s + 4, k.s + 4, 5); g.fill();
      silk(g, k.label, k.cx + hs + 4, k.cy - hs + 6, 8);
    }
    silk(g, 'FIRE', 125, 640 + 50, 10, 'center');

    // ---- piezo ----
    g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 8; g.shadowOffsetY = 4;
    gr = g.createRadialGradient(512, 552, 2, 520, 560, 24); gr.addColorStop(0, '#3a3a3a'); gr.addColorStop(1, '#0d0d0d');
    g.fillStyle = gr; g.beginPath(); g.arc(520, 560, 22, 0, 7); g.fill(); g.restore();
    g.fillStyle = '#000'; g.beginPath(); g.arc(520, 560, 4, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.arc(520, 560, 15, 0, 7); g.stroke();
    silk(g, 'BZ1', 520, 594, 9, 'center');

    // ---- reset switch ----
    const R = RESET_BTN;
    for (const [x, y] of [[R.x - 3, R.y + 4], [R.x + R.w + 3, R.y + 4], [R.x - 3, R.y + R.h - 4], [R.x + R.w + 3, R.y + R.h - 4]]) pad(g, x, y, 3);
    gr = g.createLinearGradient(R.x, R.y, R.x + R.w, R.y + R.h); gr.addColorStop(0, '#e6e6e6'); gr.addColorStop(1, '#7c7c7c');
    g.fillStyle = gr; g.fillRect(R.x, R.y, R.w, R.h);
    silk(g, 'RESET', R.x + R.w / 2, R.y + R.h + 12, 9, 'center');

    // ---- power section ----
    // heatsink + 7805
    g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 10; g.shadowOffsetY = 5;
    gr = g.createLinearGradient(500, 0, 590, 0); gr.addColorStop(0, '#9a9ea3'); gr.addColorStop(0.5, '#e2e5e8'); gr.addColorStop(1, '#8d9196');
    g.fillStyle = gr; g.fillRect(500, 660, 90, 46); g.restore();
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1;
    for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(504 + i * 10, 662); g.lineTo(504 + i * 10, 704); g.stroke(); }
    g.fillStyle = '#151515'; g.fillRect(518, 690, 54, 34);
    g.fillStyle = '#ccc'; g.font = 'bold 10px Arial'; g.textAlign = 'center'; g.fillText('LM7805', 545, 708);
    for (let i = 0; i < 3; i++) { g.fillStyle = '#bdbdbd'; g.fillRect(533 + i * 11, 724, 4, 14); pad(g, 535 + i * 11, 742, 3.4); }
    silk(g, 'VR1', 545, 756, 9, 'center');
    elco(g, 628, 690, 17, '470uF'); elco(g, 676, 712, 11, '10uF');
    silk(g, 'C1', 628, 718, 8, 'center'); silk(g, 'C2', 676, 732, 8, 'center');
    // resistors
    resistor(g, 600, 610, ['#8b4513', '#000', '#8b4513', '#c9a227']);
    resistor(g, 600, 630, ['#ff9900', '#ff9900', '#8b4513', '#c9a227']);
    silk(g, 'R1', 576, 610, 8, 'right'); silk(g, 'R2', 576, 630, 8, 'right');
    // DC jack
    g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 8; g.shadowOffsetY = 4;
    g.fillStyle = '#121212'; g.fillRect(712, 735, 62, 44); g.restore();
    g.fillStyle = '#000'; g.beginPath(); g.arc(752, 757, 10, 0, 7); g.fill();
    g.fillStyle = '#9a9a9a'; g.beginPath(); g.arc(752, 757, 2.5, 0, 7); g.fill();
    silk(g, '9V DC', 700, 790, 9, 'center'); silk(g, 'J1', 735, 726, 8, 'center');
    silk(g, 'PWR', 706, 568, 8, 'center');
    // power led base
    g.fillStyle = '#0b2410'; g.beginPath(); g.arc(706, 550, 7, 0, 7); g.fill();
  }

  function ceramic(g, x, y) {
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 3; g.shadowOffsetY = 2;
    const gr = g.createRadialGradient(x - 2, y - 2, 1, x, y, 7); gr.addColorStop(0, '#f2c14e'); gr.addColorStop(1, '#b07818');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 7, 5, 0, 0, 7); g.fill(); g.restore();
    g.fillStyle = '#5a3a08'; g.font = 'bold 5px Arial'; g.textAlign = 'center'; g.fillText('104', x, y + 2);
  }
  function elco(g, x, y, r, txt) {
    g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 8; g.shadowOffsetX = 2; g.shadowOffsetY = 4;
    const gr = g.createRadialGradient(x - r / 3, y - r / 3, 1, x, y, r); gr.addColorStop(0, '#3e5fb0'); gr.addColorStop(1, '#16285c');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore();
    g.fillStyle = 'rgba(220,220,230,0.65)'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, 2.4, 3.3); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(200,200,210,0.6)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(x - r * 0.45, y); g.lineTo(x + r * 0.45, y); g.moveTo(x, y - r * 0.45); g.lineTo(x, y + r * 0.45); g.stroke();
  }
  function resistor(g, x, y, bands) {
    g.strokeStyle = '#aaa'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 20, y); g.lineTo(x + 40, y); g.stroke();
    pad(g, x - 20, y, 3); pad(g, x + 40, y, 3);
    const gr = g.createLinearGradient(0, y - 5, 0, y + 5); gr.addColorStop(0, '#e8d7aa'); gr.addColorStop(1, '#a89260');
    g.fillStyle = gr; rr(g, x - 6, y - 5, 32, 10, 4); g.fill();
    bands.forEach((c, i) => { g.fillStyle = c; g.fillRect(x - 1 + i * 6, y - 5, 3, 10); });
  }

  // ---------------- dynamic parts ----------------
  function drawKey(g, k, lit, pressed) {
    const s = k.s, hs = s / 2, off = pressed ? 2 : 0, x = k.cx - hs, y = k.cy - hs + off;
    const fire = k.kind === 'fire';
    let gr;
    if (lit) {
      gr = g.createRadialGradient(k.cx, k.cy + off, 2, k.cx, k.cy + off, hs * 1.35);
      if (fire) { gr.addColorStop(0, '#fff1e8'); gr.addColorStop(0.3, '#ff8a70'); gr.addColorStop(0.75, '#f0301c'); gr.addColorStop(1, '#a21208'); }
      else { gr.addColorStop(0, '#fffdf0'); gr.addColorStop(0.3, '#fff09a'); gr.addColorStop(0.75, '#f5c838'); gr.addColorStop(1, '#b88a10'); }
    } else {
      gr = g.createLinearGradient(0, y, 0, y + s);
      if (fire) { gr.addColorStop(0, '#7a231c'); gr.addColorStop(1, '#3d0d09'); }
      else { gr.addColorStop(0, '#827230'); gr.addColorStop(1, '#423810'); }
    }
    if (!pressed) { g.save(); g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 4; g.shadowOffsetY = 3; }
    g.fillStyle = gr; rr(g, x, y, s, s, 6); g.fill();
    if (!pressed) g.restore();
    // frosted texture / inner bevel
    g.strokeStyle = lit ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.13)'; g.lineWidth = 1.2;
    rr(g, x + 3.5, y + 3.5, s - 7, s - 7, 4); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x + 4, y + s - 1); g.lineTo(x + s - 4, y + s - 1); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x + 5, y + 1.2); g.lineTo(x + s - 5, y + 1.2); g.stroke();
    if (!lit) { // lamp visible through the cap
      const lg = g.createRadialGradient(k.cx, k.cy + off, 1, k.cx, k.cy + off, 9);
      lg.addColorStop(0, 'rgba(255,240,200,0.18)'); lg.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = lg; g.beginPath(); g.arc(k.cx, k.cy + off, 9, 0, 7); g.fill();
    }
    // glyph
    g.fillStyle = lit ? 'rgba(120,50,0,0.45)' : 'rgba(0,0,0,0.38)';
    if (fire) {
      g.font = 'bold 13px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('FIRE', k.cx, k.cy + off + 1);
    } else {
      g.save(); g.translate(k.cx, k.cy + off);
      g.rotate({ up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }[k.dir]);
      g.beginPath(); g.moveTo(0, -9); g.lineTo(8, 5); g.lineTo(-8, 5); g.closePath(); g.fill(); g.restore();
    }
    if (lit) {
      g.save(); g.globalCompositeOperation = 'lighter';
      const og = g.createRadialGradient(k.cx, k.cy + off, hs * 0.4, k.cx, k.cy + off, hs * 2.3);
      og.addColorStop(0, fire ? 'rgba(255,90,50,0.35)' : 'rgba(255,215,90,0.32)'); og.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = og; g.fillRect(k.cx - hs * 2.4, k.cy - hs * 2.4 + off, hs * 4.8, hs * 4.8); g.restore();
    }
  }

  class BoardView {
    constructor(canvas) {
      this.cv = canvas; this.g = canvas.getContext('2d');
      this.scale = 1; this.uv = 0; this.pressed = 0;
      this.resetDown = false;
      this.resize();
    }
    resize() {
      const parent = this.cv.parentElement;
      const availW = parent.clientWidth, availH = parent.clientHeight || 900;
      const css = Math.max(0.3, Math.min(availW / W, availH / H));
      const dpr = window.devicePixelRatio || 1;
      this.cssScale = css;
      this.cv.style.width = Math.floor(W * css) + 'px'; this.cv.style.height = Math.floor(H * css) + 'px';
      const sc = css * dpr; this.scale = sc;
      this.cv.width = Math.floor(W * sc); this.cv.height = Math.floor(H * sc);
      const [sc1, sg] = mk(W, H, sc); drawStatic(sg); this.staticC = sc1;
      this.offR = ledOffSprite(sc, false); this.offG = ledOffSprite(sc, true);
      this.onR = ledOnSprite(sc, false); this.onG = ledOnSprite(sc, true);
      this.glowR = glowSprite(sc, false); this.glowG = glowSprite(sc, true);
      // bake the unlit LEDs into the static layer
      const g2 = this.staticC.getContext('2d');
      for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++)
        g2.drawImage(j === 15 ? this.offG : this.offR, ledX(i) - 16, ledY(j) - 16, 32, 32);
    }
    render(fb, keys, tone, power) {
      const g = this.g;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, this.cv.width, this.cv.height);
      g.drawImage(this.staticC, 0, 0);
      g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
      // lenses
      for (let j = 0; j < 16; j++) {
        const spr = j === 15 ? this.onG : this.onR;
        for (let i = 0; i < 16; i++) {
          const v = power ? fb[j * 16 + i] : 0; if (!v) continue;
          g.globalAlpha = Math.pow(v / 63, 0.45);
          g.drawImage(spr, ledX(i) - 16, ledY(j) - 16, 32, 32);
        }
      }
      // glow
      g.globalCompositeOperation = 'lighter';
      for (let j = 0; j < 16; j++) {
        const spr = j === 15 ? this.glowG : this.glowR;
        for (let i = 0; i < 16; i++) {
          const v = power ? fb[j * 16 + i] : 0; if (!v) continue;
          g.globalAlpha = Math.pow(v / 63, 0.8) * 0.85;
          g.drawImage(spr, ledX(i) - 48, ledY(j) - 48, 96, 96);
        }
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      // keys (lamp is wired to the switch: lit while pressed)
      for (const k of KEYDEFS) { const on = power && (keys & k.bit) !== 0; drawKey(g, k, on, (keys & k.bit) !== 0); }
      // reset button cap
      const R = RESET_BTN, d = this.resetDown ? 1.5 : 0;
      g.fillStyle = '#111'; g.beginPath(); g.arc(R.x + R.w / 2, R.y + R.h / 2 + d, 8.5, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.15)'; g.beginPath(); g.arc(R.x + R.w / 2, R.y + R.h / 2 + d, 7, 3.6, 5.6); g.stroke();
      // power led
      if (power) {
        g.drawImage(this.onG, 706 - 8, 550 - 8, 16, 16);
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6;
        g.drawImage(this.glowG, 706 - 24, 550 - 24, 48, 48);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      } else g.drawImage(this.offG, 706 - 8, 550 - 8, 16, 16);
      // speaker activity: faint vibration ring
      if (power && tone) {
        g.strokeStyle = 'rgba(255,255,255,' + (0.05 + Math.random() * 0.07) + ')'; g.lineWidth = 1;
        g.beginPath(); g.arc(520, 560, 18 + Math.random() * 1.5, 0, 7); g.stroke();
      }
      // UV eraser light on the EPROM window
      if (this.uv > 0) {
        g.globalCompositeOperation = 'lighter';
        const gr = g.createRadialGradient(EPROM.cx, EPROM.cy, 0, EPROM.cx, EPROM.cy, 60);
        gr.addColorStop(0, 'rgba(190,120,255,' + 0.9 * this.uv + ')'); gr.addColorStop(0.3, 'rgba(130,60,255,' + 0.4 * this.uv + ')'); gr.addColorStop(1, 'rgba(80,0,255,0)');
        g.fillStyle = gr; g.fillRect(EPROM.cx - 60, EPROM.cy - 60, 120, 120);
        g.globalCompositeOperation = 'source-over';
      }
    }
    hit(clientX, clientY) {
      const r = this.cv.getBoundingClientRect();
      const x = (clientX - r.left) / r.width * W, y = (clientY - r.top) / r.height * H;
      for (const k of KEYDEFS) { const hs = k.s / 2 + 7; if (Math.abs(x - k.cx) <= hs && Math.abs(y - k.cy) <= hs) return { key: k.bit }; }
      const R = RESET_BTN; if (x >= R.x - 6 && x <= R.x + R.w + 6 && y >= R.y - 6 && y <= R.y + R.h + 6) return { reset: true };
      return null;
    }
  }

  G.PetroBoard = { BoardView, W, H };
})(window);
