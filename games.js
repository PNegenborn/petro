/* PETRO - example programs in the macro language */
(function (G) {
  'use strict';
  const GAMES = {};

  GAMES['Meteor Storm (game 1)'] = `; ==========================================
;  METEOR STORM  -  game 1 for the PETRO board
;  Move along the green row, shoot the meteors
;  before they hit the ground.  It gets harder!
; ==========================================

var px, mv                    ; player x, move delay
var ba, bx, by, bt            ; bullet active, x, y, timer
var mx[4], my[4], ma[4], mt[4] ; meteors: x, y, active, timer
var i, r, top
var speed, spawn, level, hits, score, lives, hi

attract:
  clear
  scroll "METEOR STORM   HI ", hi, "   PRESS FIRE" until FIRE
  effect boxout
  score = 0
  lives = 3
  level = 1
  speed = 14                  ; frames per row a meteor falls
  spawn = 70                  ; 1 in 'spawn' chance per frame
  top = 0                     ; highest meteor slot in use
  hits = 0

newlife:
  clear
  for i = 0 to 3
    ma[i] = 0
  next
  px = 7
  ba = 0
  scroll "READY"
  scroll "LIVES ", lives

; ---------------------------------------- main loop, 50x per second
main:
  frame
  decay 60                    ; everything leaves a fading trail

  ; --- player: move left / right
  if mv > 0 then mv = mv - 1
  if mv > 0 goto drawplayer
  if not key(LEFT) goto tryright
  if px = 0 goto tryright
  px = px - 1
  mv = 4
tryright:
  if not key(RIGHT) goto drawplayer
  if px = 15 goto drawplayer
  px = px + 1
  mv = 4
drawplayer:
  led px,15,255

  ; --- bullet
  if ba = 1 goto movebullet
  if not key(FIRE) goto bulletdone
  ba = 1
  bx = px
  by = 14
  bt = 0
  beep 235,2
  goto drawbullet
movebullet:
  bt = bt + 1
  if bt < 2 goto drawbullet
  bt = 0
  if by = 0 then ba = 0
  if ba = 0 goto bulletdone
  by = by - 1
drawbullet:
  led bx,by,255
bulletdone:

  ; --- meteors
  for i = 0 to top
    if ma[i] = 1 goto mmove
    r = rnd(spawn)
    if r <> 0 goto mnext
    ma[i] = 1                 ; a new meteor appears
    mx[i] = rnd(16)
    my[i] = 0
    mt[i] = 0
    goto mdraw
mmove:
    mt[i] = mt[i] + 1
    if mt[i] < speed goto mhit
    mt[i] = 0
    my[i] = my[i] + 1
    if my[i] = 15 goto landed
mhit:
    if ba = 0 goto mdraw
    if bx <> mx[i] goto mdraw
    if by > my[i] goto mdraw
    ma[i] = 0                 ; hit!
    ba = 0
    score = score + 1
    hits = hits + 1
    beep 150,8
    burst mx[i],my[i]
    goto mnext
mdraw:
    led mx[i],my[i],255
mnext:
  next

  ; --- level up after 8 hits
  if hits < 8 goto main
  hits = 0
  level = level + 1
  if speed > 3 then speed = speed - 2
  if spawn > 25 then spawn = spawn - 9
  if top < 3 then top = top + 1
  for i = 0 to 3
    ma[i] = 0
  next
  beep 250,20
  effect boxout
  scroll "LEVEL ", level
  goto main

; ---------------------------------------- a meteor hit the ground
landed:
  beep 40,30
  burst mx[i],15
  lives = lives - 1
  if lives = 0 goto gameover
  effect boxin
  goto newlife

gameover:
  if score > hi then hi = score
  effect boxin
  clear
  scroll "GAME OVER   SCORE ", score
  goto attract
`;

  GAMES['Snake (game 2)'] = `; ==========================================
;  SNAKE  -  game 2 for the PETRO board
;  Eat the blinking apples, don't bite yourself
;  or the walls.  The green row counts apples.
; ==========================================

var sx[64], sy[64]            ; snake body, ring buffer
var h, t                      ; head and tail index
var hx, hy, nx, ny            ; head, next head position
var dx, dy, ndx, ndy          ; direction now / next step
var fx, fy, e                 ; food position, just ate
var tick, spd, apples, hi, f, v, i

attract:
  clear
  scroll "SNAKE   HI ", hi, "   PRESS FIRE" until FIRE
  effect boxout

newgame:
  clear
  apples = 0
  spd = 10                    ; frames per step
  tick = 0
  e = 0
  scroll "READY"
  for i = 0 to 2              ; 3 segments, heading right
    sx[i] = i + 5
    sy[i] = 7
    led sx[i],sy[i],110
  next
  t = 0
  h = 2
  hx = 7
  hy = 7
  led hx,hy,255
  dx = 1
  dy = 0
  ndx = 1
  ndy = 0
  call placefood

; ---------------------------------------- main loop
main:
  frame
  f = f + 1

  ; steering, never straight back into yourself
  if key(UP) then if dy <> 1 then call goup
  if key(DOWN) then if dy <> 255 then call godown
  if key(LEFT) then if dx <> 1 then call goleft
  if key(RIGHT) then if dx <> 255 then call goright

  ; blinking apple
  v = f & 8
  if v = 0 then led fx,fy,255
  if v <> 0 then led fx,fy,50

  tick = tick + 1
  if tick < spd goto main
  tick = 0

  ; one step
  dx = ndx
  dy = ndy
  nx = hx + dx
  ny = hy + dy
  if nx > 15 goto dead        ; also catches -1 (= 255)
  if ny > 14 goto dead
  led hx,hy,110               ; old head becomes body
  if nx <> fx goto move
  if ny <> fy goto move

  ; --- apple eaten: grow (tail stays)
  apples = apples + 1
  e = 1
  beep 220,4
  v = apples - 1
  v = v & 15
  led v,15,255                ; green score bar
  if v = 15 then call fullbar
  v = apples % 3
  if v = 0 then if spd > 3 then spd = spd - 1
  v = h - t                   ; maximum length 62
  v = v & 63
  if v < 61 goto advance

move:
  led sx[t],sy[t],0           ; tail moves on
  t = t + 1
  t = t & 63
  v = getled(nx,ny)
  if v <> 0 goto dead         ; bit yourself

advance:
  h = h + 1
  h = h & 63
  sx[h] = nx
  sy[h] = ny
  hx = nx
  hy = ny
  led hx,hy,255
  if e = 1 then call placefood
  e = 0
  goto main

; ---------------------------------------- subroutines
goup:
  ndx = 0
  ndy = 255
  ret
godown:
  ndx = 0
  ndy = 1
  ret
goleft:
  ndx = 255
  ndy = 0
  ret
goright:
  ndx = 1
  ndy = 0
  ret

placefood:                    ; random free spot in the red area
  fx = rnd(16)
  fy = rnd(15)
  v = getled(fx,fy)
  if v <> 0 goto placefood
  ret

fullbar:                      ; 16 apples: fanfare, empty the bar
  beep 250,15
  for i = 0 to 15
    led i,15,0
  next
  ret

; ---------------------------------------- game over
dead:
  beep 40,30
  burst hx,hy
  frame 25
  if apples > hi then hi = apples
  effect boxin
  clear
  scroll "GAME OVER   APPLES ", apples
  goto attract
`;

  GAMES['Simon (game 3)'] = `; ==========================================
;  SIMON  -  game 3 for the PETRO board
;  Watch the sequence, then repeat it with
;  the arrow keys.  One step longer each round.
; ==========================================

var seq[64], n, t, i, p, k, v, d, tn, tm
var x, y, x0, y0, x1, y1, hi, score

attract:
  clear
  scroll "SIMON   HI ", hi, "   PRESS FIRE" until FIRE
  effect boxout

newgame:
  n = 0
  clear
  for p = 0 to 3              ; the four fields, dimmed
    v = 25
    call region
  next
  frame 30

nextround:
  seq[n] = rnd(4)
  n = n + 1
  d = n / 2                   ; it gets faster
  if d > 11 then d = 11
  d = 18 - d
  frame 20

  ; --- Simon plays the sequence
  t = n - 1
  for i = 0 to t
    p = seq[i]
    call flash
    frame 5
  next

  ; --- your turn
  for i = 0 to t
    call getkey
    if k = 255 goto fail      ; too slow
    p = k
    call flash
    if k <> seq[i] goto fail
  next
  beep 250,3
  if n = 64 goto winner
  goto nextround

; ---------------------------------------- subroutines
getkey:                       ; k = 0 up, 1 down, 2 left, 3 right, 255 = time out
  frame
  if key(UP) goto getkey      ; wait until all arrows are released
  if key(DOWN) goto getkey
  if key(LEFT) goto getkey
  if key(RIGHT) goto getkey
  tm = 0
gk1:
  frame
  tm = tm + 1
  if tm = 250 goto gkout      ; 5 seconds
  k = 255
  if key(UP) then k = 0
  if key(DOWN) then k = 1
  if key(LEFT) then k = 2
  if key(RIGHT) then k = 3
  if k = 255 goto gk1
  ret
gkout:
  k = 255
  ret

flash:                        ; light field p with its own tone
  tn = 209                    ; up    659 Hz
  if p = 1 then tn = 185      ; down  440 Hz
  if p = 2 then tn = 161      ; left  330 Hz
  if p = 3 then tn = 200      ; right 554 Hz
  beep tn,d
  v = 255
  call region
  frame d
  v = 25
  call region
  ret

region:                       ; draw field p with brightness v
  if p = 0 goto reg0
  if p = 1 goto reg1
  if p = 2 goto reg2
  x0 = 12                     ; right
  y0 = 5
  x1 = 15
  y1 = 10
  goto regdraw
reg0:                         ; up
  x0 = 5
  y0 = 0
  x1 = 10
  y1 = 3
  goto regdraw
reg1:                         ; down
  x0 = 5
  y0 = 12
  x1 = 10
  y1 = 15
  goto regdraw
reg2:                         ; left
  x0 = 0
  y0 = 5
  x1 = 3
  y1 = 10
regdraw:
  for y = y0 to y1
    for x = x0 to x1
      led x,y,v
    next
  next
  ret

; ---------------------------------------- end
fail:
  beep 30,40
  p = seq[i]                  ; blink the field you should have pressed
  for t = 0 to 2
    v = 255
    call region
    frame 8
    v = 25
    call region
    frame 8
  next
  score = n - 1
  if score > hi then hi = score
  effect boxin
  clear
  scroll "GAME OVER   SCORE ", score
  goto attract

winner:
  effect boxout
  scroll "PERFECT MEMORY!"
  score = 64
  hi = 64
  goto attract
`;

  GAMES['Breakout (game 4)'] = `; ==========================================
;  BREAKOUT  -  game 4 for the PETRO board
;  Bat on the green row.  Top bricks need
;  two hits.  Clear the wall for the next level.
; ==========================================

var bk[40]                    ; bricks: 5 rows of 8, value = hits left
var bx, mv                    ; bat x (4 wide), move delay
var x, y, dx, dy, nx, ny      ; ball
var bs, tick, bricks, lives, level
var sh, sl, hh, hl            ; score and hi score as hundreds + rest (a byte stops at 255)
var i, r, c, v, xx, yy, off

attract:
  clear
  if hh = 0 then scroll "BREAKOUT   HI ", hl, "   PRESS FIRE" until FIRE
  if hh = 0 goto started
  if hl < 10 then scroll "BREAKOUT   HI ", hh, "0", hl, "   PRESS FIRE" until FIRE
  if hl >= 10 then scroll "BREAKOUT   HI ", hh, hl, "   PRESS FIRE" until FIRE
started:
  effect boxout
  sh = 0
  sl = 0
  lives = 3
  level = 1
  bs = 6                      ; frames per ball step

newlevel:
  for i = 0 to 39
    bk[i] = 1
  next
  for i = 0 to 15             ; top two rows are hard
    bk[i] = 2
  next
  bricks = 40

newball:
  clear
  scroll "READY"
  bx = 6
  x = 7
  y = 14
  dx = 1
  dy = 255
  tick = 0

; ---------------------------------------- main loop
main:
  frame
  decay 70

  ; --- bat
  if mv > 0 then mv = mv - 1
  if mv > 0 goto drawbat
  if key(LEFT) then if bx > 0 then call batleft
  if key(RIGHT) then if bx < 12 then call batright
drawbat:
  for i = 0 to 3
    xx = bx + i
    led xx,15,255
  next

  ; --- bricks
  i = 0
  for r = 0 to 4
    yy = r + 1
    for c = 0 to 7
      v = bk[i]
      if v = 0 goto nobrick
      v = v * 120             ; 1 hit left: dim, 2: bright
      xx = c * 2
      led xx,yy,v
      xx = xx + 1
      led xx,yy,v
nobrick:
      i = i + 1
    next
  next

  ; --- ball
  tick = tick + 1
  if tick < bs goto drawball
  tick = 0
  nx = x + dx
  if nx > 15 then call bouncex    ; side walls
  ny = y + dy
  if ny > 15 then call bouncey    ; ceiling
  if ny = 0 goto move
  if ny > 5 goto checkbat

  ; brick?
  i = ny - 1
  i = i * 8
  c = nx / 2
  i = i + c
  if bk[i] = 0 goto move
  bk[i] = bk[i] - 1
  call point
  beep 230,2
  if bk[i] = 0 then bricks = bricks - 1
  dy = 0 - dy
  ny = y
  if bricks = 0 goto cleared
  goto move

checkbat:
  if ny < 15 goto move
  off = nx - bx
  if off > 3 goto lost        ; missed (also catches nx < bx)
  beep 180,2
  dy = 255
  ny = y + dy
  if off = 0 then dx = 255    ; the edges steer the ball
  if off = 3 then dx = 1
  if off = 1 then call midleft    ; the middle toggles straight / slanted
  if off = 2 then call midright

move:
  x = nx
  y = ny
drawball:
  led x,y,255
  goto main

; ---------------------------------------- subroutines
point:                        ; score + 1 with carry into the hundreds
  sl = sl + 1
  if sl < 100 then ret
  sl = 0
  sh = sh + 1
  ret

batleft:
  bx = bx - 1
  mv = 2
  ret
batright:
  bx = bx + 1
  mv = 2
  ret
bouncex:
  dx = 0 - dx
  nx = x + dx
  ret
bouncey:
  dy = 1
  ny = y + dy
  if dx <> 0 then ret
  dx = 1                      ; a straight ball leaves the ceiling slanted
  r = rnd(2)
  if r = 0 then dx = 255
  nx = x + dx
  if nx > 15 then call bouncex
  ret
midleft:
  if dx = 0 goto ml1
  dx = 0
  ret
ml1:
  dx = 255
  ret
midright:
  if dx = 0 goto mr1
  dx = 0
  ret
mr1:
  dx = 1
  ret

; ---------------------------------------- events
lost:
  beep 40,25
  burst x,15
  lives = lives - 1
  if lives = 0 goto gameover
  scroll "LIVES ", lives
  goto newball

cleared:
  beep 250,20
  effect boxout
  level = level + 1
  if bs > 2 then bs = bs - 1
  scroll "LEVEL ", level
  goto newlevel

gameover:
  if sh > hh then call newhi
  if sh = hh then if sl > hl then call newhi
  effect boxin
  clear
  if sh = 0 then scroll "GAME OVER   SCORE ", sl
  if sh = 0 goto attract
  if sl < 10 then scroll "GAME OVER   SCORE ", sh, "0", sl
  if sl >= 10 then scroll "GAME OVER   SCORE ", sh, sl
  goto attract

newhi:
  hh = sh
  hl = sl
  ret
`;

  GAMES['Road Race (game 5)'] = `; ==========================================
;  ROAD RACE  -  game 5 for the PETRO board
;  Your car drives on the green row.  Stay on
;  the winding road and dodge the traffic.
;  The road gets faster and narrower.
; ==========================================

var rl[16], rr[16], ob[16]    ; per row: left wall, right wall, car (255 = none)
var rw, lim, px, mv
var spd, tick, spawn, cnt, score, hi, ph
var i, y, yy, x, v, r

attract:
  clear
  scroll "ROAD RACE   HI ", hi, "   PRESS FIRE" until FIRE
  effect boxout
  rw = 8                      ; road width
  spd = 8                     ; frames per row
  spawn = 6                   ; 1 in 6 rows has a car
  cnt = 0
  score = 0
  for i = 0 to 15
    rl[i] = 3
    rr[i] = 12
    ob[i] = 255
  next
  px = 7
  clear
  scroll "READY"

; ---------------------------------------- main loop
main:
  frame

  ; --- steering
  if mv > 0 then mv = mv - 1
  if mv > 0 goto steered
  if key(LEFT) then if px > 0 then call goleft
  if key(RIGHT) then if px < 15 then call goright
steered:

  ; --- the road moves one row down
  tick = tick + 1
  if tick < spd goto draw
  tick = 0
  for i = 0 to 14
    y = 15 - i
    yy = y - 1
    rl[y] = rl[yy]
    rr[y] = rr[yy]
    ob[y] = ob[yy]
  next
  ph = ph + 1

  ; new row at the top: the road wanders
  v = rl[0]
  lim = 14 - rw
  r = rnd(3)
  if r = 0 then if v > 0 then v = v - 1
  if r = 2 then if v < lim then v = v + 1
  if v > lim then v = lim
  rl[0] = v
  x = v + rw
  rr[0] = x + 1
  ob[0] = 255
  r = rnd(spawn)
  if r = 0 then call newcar

  ; score and difficulty
  cnt = cnt + 1
  if cnt < 5 goto draw
  cnt = 0
  score = score + 1
  v = score & 15
  if v <> 0 goto draw
  beep 240,6                  ; every 80 rows: faster, narrower, busier
  if spd > 2 then spd = spd - 1
  if rw > 5 then rw = rw - 1
  if spawn > 3 then spawn = spawn - 1

draw:
  clear
  for y = 0 to 15
    v = rl[y]
    x = rr[y]
    r = y + ph                ; dashed centre line
    r = r & 2
    if r = 0 goto nodash
    x = x + v
    x = x / 2
    led x,y,20
    x = rr[y]
nodash:
    led v,y,130
    led x,y,130
    x = ob[y]
    if x < 16 then led x,y,255
  next
  led px,15,255

  ; --- crash?
  if px <= rl[15] goto crash
  if px >= rr[15] goto crash
  if ob[15] = px goto crash
  goto main

; ---------------------------------------- subroutines
goleft:
  px = px - 1
  mv = 3
  ret
goright:
  px = px + 1
  mv = 3
  ret
newcar:                       ; a car somewhere on the new row
  x = rnd(rw)
  x = x + rl[0]
  ob[0] = x + 1
  ret

crash:
  beep 40,30
  burst px,15
  frame 20
  if score > hi then hi = score
  effect boxin
  clear
  scroll "CRASH!   SCORE ", score
  goto attract
`;

  GAMES['Tron (game 6)'] = `; ==========================================
;  TRON  -  game 6 for the PETRO board
;  Light cycles: you (bright) against the
;  computer (dim).  Don't hit any wall or trail.
;  First to 5 rounds wins.  Wins: green row.
; ==========================================

var dxa[4], dya[4]            ; 0 up, 1 right, 2 down, 3 left
var px, py, pd, nd            ; you
var cx, cy, cd                ; computer
var nx, ny, mx, my, tx, ty
var d, n, v, r, t, i, x
var fs, fl, fr, pdead, cdead
var spd, tick, pw, cw

  dxa[0] = 0
  dxa[1] = 1
  dxa[2] = 0
  dxa[3] = 255
  dya[0] = 255
  dya[1] = 0
  dya[2] = 1
  dya[3] = 0

attract:
  clear
  scroll "TRON   PRESS FIRE" until FIRE
  effect boxout
  pw = 0
  cw = 0
  spd = 6                     ; frames per step

newround:
  clear
  scroll "READY"
  call showwins
  px = 3
  py = 7
  pd = 1
  nd = 1
  cx = 12
  cy = 7
  cd = 3
  led px,py,255
  led cx,cy,200
  frame 25

; ---------------------------------------- main loop
main:
  frame
  if key(UP) then if pd <> 2 then nd = 0
  if key(RIGHT) then if pd <> 3 then nd = 1
  if key(DOWN) then if pd <> 0 then nd = 2
  if key(LEFT) then if pd <> 1 then nd = 3
  tick = tick + 1
  if tick < spd goto main
  tick = 0
  pd = nd
  call cpu

  led px,py,140               ; heads become trails
  led cx,cy,40
  nx = px + dxa[pd]
  ny = py + dya[pd]
  mx = cx + dxa[cd]
  my = cy + dya[cd]
  tx = nx
  ty = ny
  call blocked
  pdead = v
  tx = mx
  ty = my
  call blocked
  cdead = v
  if nx = mx then if ny = my then call bothdead
  if pdead = 1 goto roundend
  if cdead = 1 goto roundend
  px = nx
  py = ny
  cx = mx
  cy = my
  led px,py,255
  led cx,cy,200
  goto main

; ---------------------------------------- subroutines
blocked:                      ; v = 1 if (tx,ty) is a wall or trail
  v = 1
  if tx > 15 then ret
  if ty > 14 then ret         ; row 15 shows the score
  v = getled(tx,ty)
  if v <> 0 then v = 1
  ret

bothdead:
  pdead = 1
  cdead = 1
  ret

freelen:                      ; n = free cells in direction d from the computer, max 6
  tx = cx
  ty = cy
  n = 0
fl1:
  tx = tx + dxa[d]
  ty = ty + dya[d]
  if tx > 15 then ret
  if ty > 14 then ret
  v = getled(tx,ty)
  if v <> 0 then ret
  n = n + 1
  if n < 6 goto fl1
  ret

cpu:                          ; look straight, left and right; go where there is room
  d = cd
  call freelen
  fs = n
  d = cd + 3
  d = d & 3
  call freelen
  fl = n
  d = cd + 1
  d = d & 3
  call freelen
  fr = n
  r = rnd(10)
  if r = 0 goto cpuwander     ; now and then a surprise turn
  if fs >= fl then if fs >= fr then ret
  if fl > fr goto cpuleft
  if fr > fl goto cpuright
  r = rnd(2)
  if r = 0 goto cpuleft
  goto cpuright
cpuwander:
  if fl >= 4 goto cpuleft
  if fr >= 4 goto cpuright
  ret
cpuleft:
  if fl = 0 then ret
  cd = cd + 3
  cd = cd & 3
  ret
cpuright:
  if fr = 0 then ret
  cd = cd + 1
  cd = cd & 3
  ret

showwins:                     ; green row: your wins left, computer right
  for i = 0 to 15
    led i,15,0
  next
  if pw = 0 goto sw2
  t = pw - 1
  for i = 0 to t
    led i,15,255
  next
sw2:
  if cw = 0 then ret
  t = cw - 1
  for i = 0 to t
    x = 15 - i
    led x,15,70
  next
  ret

; ---------------------------------------- end of a round
roundend:
  beep 40,25
  if pdead = 1 then if cdead = 0 then cw = cw + 1
  if cdead = 1 then if pdead = 0 then pw = pw + 1
  if pdead = 1 then burst px,py
  if cdead = 1 then burst cx,cy
  call showwins
  frame 40
  if pw = 5 goto youwin
  if cw = 5 goto cpuwins
  if spd > 3 then spd = spd - 1
  goto newround

youwin:
  beep 250,20
  effect boxout
  scroll "YOU WIN!  5 - ", cw
  goto attract

cpuwins:
  effect boxin
  scroll "COMPUTER WINS  ", pw, " - 5"
  goto attract
`;

  GAMES['Demo 1 - basics'] = `; ==========================================
;  DEMO 1 - BASICS: text, boxes, brightness
; ==========================================
var x, y, t, n, r, d, q

loop:
  clear
  scroll "PETRO 16X16  Z80 LED BOARD"
  effect boxout
  effect boxin

  ; brightness gradient: 256 levels per led
  for y = 0 to 15
    for x = 0 to 15
      t = x + y
      t = t * 8
      led x,y,t
    next
  next
  frame 150

  ; pulsing screen
  for n = 0 to 3
    for t = 0 to 31
      x = t * 8
      fill x
      frame
    next
    for t = 0 to 31
      x = 31 - t
      x = x * 8
      fill x
      frame
    next
  next

  ; rain: shift the screen down one row by reading the leds back
  clear
  for n = 0 to 200
    for y = 0 to 13
      t = 13 - y
      d = t + 1
      for x = 0 to 15
        r = getled(x,t)
        q = r / 4
        r = r - q
        led x,d,r
      next
    next
    for x = 0 to 15
      led x,0,0
    next
    x = rnd(16)
    led x,0,255
    frame 3
  next
  goto loop
`;

  GAMES['Demo 2 - effects'] = `; ==========================================
;  DEMO 2 - EFFECTS
;  spinning smiley, radar, lissajous comet,
;  matrix rain, 3D starfield and fire
; ==========================================

var t, a, s, x, y, v, i, k, n
var sx[12], sy[12], vx[12], vy[12], age[12]

loop:
  clear
  scroll "DEMO 2  -  EFFECTS"

; ---------------------------------------- 1. spinning smiley
  for i = 0 to 255              ; draw it from the data table
    v = face[i]
    x = i & 15
    y = i >> 4
    led x,y,v
  next
  store                         ; keep a copy in the picture buffer
  frame 60
  for t = 0 to 127              ; two turns, faster and faster
    a = t * t
    a = a / 32
    a = a * 4
    clear
    turn a,64
    frame
  next
  for t = 0 to 255              ; turn while zooming in and out
    s = sin(t)
    s = s / 2
    s = s + 24                  ; size 24 .. 151
    a = t * 3
    clear
    turn a,s
    frame
  next
  for t = 0 to 63               ; spin away into the distance
    a = t * 8
    s = 64 - t
    clear
    turn a,s
    frame
  next

; ---------------------------------------- 2. radar
  clear
  for x = 8 to 15               ; one line from the centre
    led x,7,255
    led x,8,255
  next
  store
  clear
  for n = 0 to 1
  for t = 0 to 255
    decay 10
    a = t * 3
    turn a,64
    v = rnd(40)                 ; now and then a blip
    if v = 0 then call blip
    if a < 3 then beep 240,1
    frame
  next
  next

; ---------------------------------------- 3. lissajous comet
  clear
  for n = 0 to 2
  for t = 0 to 255
    decay 22
    a = t * 3
    x = sin(a)
    x = x / 16
    a = t * 2
    a = a + 64
    y = sin(a)
    y = y / 18
    led x,y,255
    x = 15 - x                  ; and its mirror image
    y = 14 - y
    led x,y,140
    frame
  next
  next

; ---------------------------------------- 4. matrix rain
  clear
  for n = 0 to 1
  for t = 0 to 199
    decay 26
    shift DOWN
    for k = 0 to 1
      v = rnd(3)
      if v = 0 then call drop
    next
    frame 2
  next
  next

; ---------------------------------------- 5. 3D starfield
  clear
  for i = 0 to 11
    call newstar
    age[i] = rnd(16)
  next
  for n = 0 to 1
  for t = 0 to 249
    decay 110
    for i = 0 to 11
      k = age[i] / 4            ; stars speed up as they come closer
      k = k + 1
      v = vx[i] * k
      sx[i] = sx[i] + v
      v = vy[i] * k
      sy[i] = sy[i] + v
      age[i] = age[i] + 1
      if sx[i] > 127 then call newstar
      if sy[i] > 119 then call newstar
      x = sx[i] >> 3
      y = sy[i] >> 3
      v = age[i] * 12
      if age[i] > 20 then v = 255
      led x,y,v
    next
    frame
  next
  next

; ---------------------------------------- 6. fire
  clear
  for n = 0 to 1
  for t = 0 to 199
    for x = 0 to 15             ; glowing embers on the green row
      v = rnd(0)
      led x,15,v
    next
    v = rnd(4)
    if v = 0 then call spark
    flames 9
    frame
  next
  next
  for t = 0 to 40               ; burn out
    for x = 0 to 15
      led x,15,0
    next
    flames 12
    frame
  next
  goto loop

; ---------------------------------------- subroutines
blip:
  x = rnd(14)
  y = rnd(14)
  led x,y,255
  ret

drop:                           ; new falling streak
  x = rnd(16)
  led x,0,255
  ret

newstar:                        ; start near the centre, random direction
  sx[i] = rnd(8)
  sx[i] = sx[i] + 56
  sy[i] = rnd(8)
  sy[i] = sy[i] + 56
  vx[i] = rnd(7)
  vx[i] = vx[i] - 3             ; -3 .. 3
  vy[i] = rnd(7)
  vy[i] = vy[i] - 3
  if vx[i] = 0 then if vy[i] = 0 then vx[i] = 2
  age[i] = 0
  ret

spark:                          ; a hot spot shooting up
  x = rnd(16)
  y = rnd(4)
  y = y + 10
  led x,y,255
  ret

; ---------------------------------------- data
; 16 x 16 smiley, brightness per led
data face = 0,0,0,0,0,0,255,255,255,255,0,0,0,0,0,0
data face = 0,0,0,0,255,255,255,255,255,255,255,255,0,0,0,0
data face = 0,0,0,255,255,30,30,30,30,30,30,255,255,0,0,0
data face = 0,0,255,30,30,30,30,30,30,30,30,30,30,255,0,0
data face = 0,255,255,30,30,255,30,30,30,30,255,30,30,255,255,0
data face = 0,255,30,30,30,255,30,30,30,30,255,30,30,30,255,0
data face = 255,255,30,30,30,30,30,30,30,30,30,30,30,30,255,255
data face = 255,255,30,110,30,30,30,30,30,30,30,30,110,30,255,255
data face = 255,255,30,30,255,30,30,30,30,30,30,255,30,30,255,255
data face = 255,255,30,30,30,255,30,30,30,30,255,30,30,30,255,255
data face = 0,255,30,30,30,30,255,255,255,255,30,30,30,30,255,0
data face = 0,255,255,30,30,30,30,30,30,30,30,30,30,255,255,0
data face = 0,0,255,30,30,30,30,30,30,30,30,30,30,255,0,0
data face = 0,0,0,255,255,30,30,30,30,30,30,255,255,0,0,0
data face = 0,0,0,0,255,255,255,255,255,255,255,255,0,0,0,0
data face = 0,0,0,0,0,0,255,255,255,255,0,0,0,0,0,0
`;

  GAMES['Demo 3 - top of the bill'] = `; ==========================================
;  DEMO 3 - TOP OF THE BILL
;  plasma, water ripples, rotozoomer,
;  3D tunnel and fireworks
; ==========================================

var t, n, x, y, i, v, w, a, s, c, k
var ax[16]
var px[16], py[16], vx[16], vy[16], life[16]
var ex, ey, rx, ry

loop:
  clear
  scroll "DEMO 3  -  TOP OF THE BILL"
  fill 255                      ; flash
  for t = 0 to 25
    decay 10
    frame
  next

; ---------------------------------------- 1. plasma
  for t = 0 to 255
    for x = 0 to 15             ; one sine per column ...
      a = x * 20
      a = a + t
      a = sin(a)
      ax[x] = a / 2
    next
    i = 0
    for y = 0 to 15
      a = y * 14                ; ... and one per row
      w = t * 3
      a = a - w
      a = sin(a)
      w = a / 2
      for x = 0 to 15
        v = ax[x] + w
        a = t * 2
        v = v + a               ; colour cycling
        v = sin(v)
        led x,y,v
      next
    next
    frame
  next

; ---------------------------------------- 2. water ripples, two drops
  for t = 0 to 255
    for i = 0 to 255
      a = t * 6
      a = d1[i] - a
      v = sin(a)
      v = v / 2
      a = t * 5
      a = d2[i] - a
      w = sin(a)
      w = w / 2
      v = v + w                 ; two waves add up: interference
      x = i & 15
      y = i >> 4
      led x,y,v
    next
  next

; ---------------------------------------- 3. rotozoomer
  clear
  for y = 0 to 15               ; texture: checkerboard with a glowing dot
    for x = 0 to 15
      v = x ^ y
      v = v & 8
      if v = 0 then v = 30
      if v = 8 then v = 160
      led x,y,v
    next
  next
  for x = 3 to 4
    for y = 3 to 4
      led x,y,255
    next
  next
  store
  for n = 0 to 1
  for t = 0 to 255
    a = t * 2
    s = sin(t)
    s = s / 3
    s = s + 12                  ; zoom 12 .. 97
    tile a,s
    frame
  next
  next

; ---------------------------------------- 4. tunnel
  for n = 0 to 1
  for t = 0 to 255
    w = t * 4                   ; fly forward
    c = t * 2                   ; and twist
    for i = 0 to 255
      v = depth[i] + w
      a = angle[i] + c
      v = v ^ a
      v = v & 32
      if v = 0 then v = shade[i] / 5
      if v = 32 then v = shade[i]
      x = i & 15
      y = i >> 4
      led x,y,v
    next
  next
  next

; ---------------------------------------- 5. fireworks
  clear
  for k = 0 to 6
    call rocket
    call explode
    for t = 0 to 45
      decay 20
      call particles
      frame
    next
  next
  for t = 0 to 60
    decay 8
    frame
  next
  effect boxout
  scroll "PETRO  -  GREETINGS TO ROBIN!"
  goto loop

; ---------------------------------------- subroutines
rocket:                         ; a rocket climbs from the green row
  rx = rnd(10)
  rx = rx + 3
  ry = rnd(4)
  ry = ry + 2
  y = 15
rk1:
  decay 60
  led rx,y,255
  v = y * 8
  v = v + 100
  beep v,1
  frame 2
  y = y - 1
  if y > ry goto rk1
  ret

explode:                        ; 16 sparks in a circle, positions x16
  beep 25,12
  for i = 0 to 15
    px[i] = rx * 16
    px[i] = px[i] + 8
    py[i] = ry * 16
    py[i] = py[i] + 8
    a = i * 16
    a = a + t
    v = cos(a)
    v = v / 16
    vx[i] = v - 8              ; -8 .. 7 sixteenths per frame
    v = sin(a)
    v = v / 16
    vy[i] = v - 9
    life[i] = rnd(16)
    life[i] = life[i] + 24
  next
  ret

particles:                      ; move, gravity, draw
  for i = 0 to 15
    if life[i] = 0 goto pnext
    life[i] = life[i] - 1
    px[i] = px[i] + vx[i]
    py[i] = py[i] + vy[i]
    v = t & 3
    if v = 0 then vy[i] = vy[i] + 1
    x = px[i] >> 4
    y = py[i] >> 4
    v = life[i] * 8
    led x,y,v
pnext:
  next
  ret

; ---------------------------------------- precomputed tables
; distance to the centre x 40
data d1 = 168,141,116,94,75,60,50,45,45,50,60,75,94,116,141,168
data d1 = 141,112,85,60,39,23,11,5,5,11,23,39,60,85,112,141
data d1 = 116,85,55,28,5,242,228,221,221,228,242,5,28,55,85,116
data d1 = 94,60,28,255,228,206,190,181,181,190,206,228,255,28,60,94
data d1 = 75,39,5,228,198,172,152,141,141,152,172,198,228,5,39,75
data d1 = 60,23,242,206,172,141,117,102,102,117,141,172,206,242,23,60
data d1 = 50,11,228,190,152,117,85,63,63,85,117,152,190,228,11,50
data d1 = 45,5,221,181,141,102,63,28,28,63,102,141,181,221,5,45
data d1 = 45,5,221,181,141,102,63,28,28,63,102,141,181,221,5,45
data d1 = 50,11,228,190,152,117,85,63,63,85,117,152,190,228,11,50
data d1 = 60,23,242,206,172,141,117,102,102,117,141,172,206,242,23,60
data d1 = 75,39,5,228,198,172,152,141,141,152,172,198,228,5,39,75
data d1 = 94,60,28,255,228,206,190,181,181,190,206,228,255,28,60,94
data d1 = 116,85,55,28,5,242,228,221,221,228,242,5,28,55,85,116
data d1 = 141,112,85,60,39,23,11,5,5,11,23,39,60,85,112,141
data d1 = 168,141,116,94,75,60,50,45,45,50,60,75,94,116,141,168
; distance to (2,12) x 40
data d2 = 231,226,224,226,231,239,250,8,25,44,65,88,113,139,167,196
data d2 = 191,186,184,186,191,200,212,227,245,10,32,57,83,110,139,169
data d2 = 152,146,144,146,152,162,175,191,210,232,0,26,54,83,113,144
data d2 = 113,106,104,106,113,123,138,156,177,200,226,253,26,57,88,120
data d2 = 74,66,64,66,74,86,102,121,144,169,197,226,0,32,65,99
data d2 = 35,27,24,27,35,49,66,88,113,140,169,200,232,10,44,79
data d2 = 253,243,240,243,253,12,32,56,83,113,144,177,210,245,25,61
data d2 = 215,204,200,204,215,233,0,27,56,88,121,156,191,227,8,45
data d2 = 179,165,160,165,179,200,226,0,32,66,102,138,175,212,250,32
data d2 = 144,126,120,126,144,170,200,233,12,49,86,123,162,200,239,22
data d2 = 113,89,80,89,113,144,179,215,253,35,74,113,152,191,231,14
data d2 = 89,57,40,57,89,126,165,204,243,27,66,106,146,186,226,10
data d2 = 80,40,0,40,80,120,160,200,240,24,64,104,144,184,224,8
data d2 = 89,57,40,57,89,126,165,204,243,27,66,106,146,186,226,10
data d2 = 113,89,80,89,113,144,179,215,253,35,74,113,152,191,231,14
data d2 = 144,126,120,126,144,170,200,233,12,49,86,123,162,200,239,22
; tunnel: depth = 384 / distance
data depth = 36,39,41,44,46,49,50,51,51,50,49,46,44,41,39,36
data depth = 39,42,45,49,52,55,58,59,59,58,55,52,49,45,42,39
data depth = 41,45,49,54,59,64,67,70,70,67,64,59,54,49,45,41
data depth = 44,49,54,60,67,75,81,85,85,81,75,67,60,54,49,44
data depth = 46,52,59,67,78,89,101,109,109,101,89,78,67,59,52,46
data depth = 49,55,64,75,89,109,132,151,151,132,109,89,75,64,55,49
data depth = 50,58,67,81,101,132,181,243,243,181,132,101,81,67,58,50
data depth = 51,59,70,85,109,151,243,255,255,243,151,109,85,70,59,51
data depth = 51,59,70,85,109,151,243,255,255,243,151,109,85,70,59,51
data depth = 50,58,67,81,101,132,181,243,243,181,132,101,81,67,58,50
data depth = 49,55,64,75,89,109,132,151,151,132,109,89,75,64,55,49
data depth = 46,52,59,67,78,89,101,109,109,101,89,78,67,59,52,46
data depth = 44,49,54,60,67,75,81,85,85,81,75,67,60,54,49,44
data depth = 41,45,49,54,59,64,67,70,70,67,64,59,54,49,45,41
data depth = 39,42,45,49,52,55,58,59,59,58,55,52,49,45,42,39
data depth = 36,39,41,44,46,49,50,51,51,50,49,46,44,41,39,36
; tunnel: angle around the centre, 0..255
data angle = 160,163,166,170,174,179,184,189,195,200,205,210,214,218,221,224
data angle = 157,160,163,167,172,177,183,189,195,201,207,212,217,221,224,227
data angle = 154,157,160,164,169,175,181,188,196,203,209,215,220,224,227,230
data angle = 150,153,156,160,165,171,179,187,197,205,213,219,224,228,231,234
data angle = 146,148,151,155,160,167,176,186,198,208,217,224,229,233,236,238
data angle = 141,143,145,149,153,160,170,184,200,214,224,231,235,239,241,243
data angle = 136,137,139,141,144,150,160,179,205,224,234,240,243,245,247,248
data angle = 131,131,132,133,134,136,141,160,224,243,248,250,251,252,253,253
data angle = 125,125,124,123,122,120,115,96,32,13,8,6,5,4,3,3
data angle = 120,119,117,115,112,106,96,77,51,32,22,16,13,11,9,8
data angle = 115,113,111,107,103,96,86,72,56,42,32,25,21,17,15,13
data angle = 110,108,105,101,96,89,80,70,58,48,39,32,27,23,20,18
data angle = 106,103,100,96,91,85,77,69,59,51,43,37,32,28,25,22
data angle = 102,99,96,92,87,81,75,68,60,53,47,41,36,32,29,26
data angle = 99,96,93,89,84,79,73,67,61,55,49,44,39,35,32,29
data angle = 96,93,90,86,82,77,72,67,61,56,51,46,42,38,35,32
; tunnel: darker towards the centre
data shade = 255,255,255,255,255,255,255,255,255,255,255,255,255,255,255,255
data shade = 255,255,255,255,255,255,242,233,233,242,255,255,255,255,255,255
data shade = 255,255,255,255,233,202,182,173,173,182,202,233,255,255,255,255
data shade = 255,255,255,222,182,153,132,123,123,132,153,182,222,255,255,255
data shade = 255,255,233,182,142,112,93,82,82,93,112,142,182,233,255,255
data shade = 255,255,202,153,112,82,62,52,52,62,82,112,153,202,255,255
data shade = 255,242,182,132,93,62,42,32,32,42,62,93,132,182,242,255
data shade = 255,233,173,123,82,52,32,22,22,32,52,82,123,173,233,255
data shade = 255,233,173,123,82,52,32,22,22,32,52,82,123,173,233,255
data shade = 255,242,182,132,93,62,42,32,32,42,62,93,132,182,242,255
data shade = 255,255,202,153,112,82,62,52,52,62,82,112,153,202,255,255
data shade = 255,255,233,182,142,112,93,82,82,93,112,142,182,233,255,255
data shade = 255,255,255,222,182,153,132,123,123,132,153,182,222,255,255,255
data shade = 255,255,255,255,233,202,182,173,173,182,202,233,255,255,255,255
data shade = 255,255,255,255,255,255,242,233,233,242,255,255,255,255,255,255
data shade = 255,255,255,255,255,255,255,255,255,255,255,255,255,255,255,255
`;

  GAMES['Demo 4 - music'] = `; ==========================================
;  DEMO 4 - MUSIC
;  Five tunes on the piezo, each with its own
;  animation.  Notes are stored as data:
;  a note number (0 = rest) and a length.
; ==========================================

var song, i, n, d, len, f, g, p, tempo, tr, t
var x, y, v, a, k, h, top, col

start:
  clear
  scroll "DEMO 4  -  MUSIC"

  ; ---- 1. Grieg, faster and faster
  song = 0
  scroll "IN THE HALL OF THE MOUNTAIN KING"
  tr = 0
  tempo = 9
  call play
  tempo = 7
  call play
  tempo = 5
  call play
  tempo = 4
  tr = 12                       ; an octave higher
  call play
  tempo = 3
  call play
  p = pitch[1]
  beep p,40
  burst 7,7
  effect boxout

  ; ---- 2. the tune everybody knows from Tetris
  song = 1
  clear
  scroll "KOROBEINIKI - RUSSIAN FOLK SONG"
  tr = 0
  tempo = 6
  call play
  call play
  frame 30

  ; ---- 3. Beethoven, as a piano roll
  song = 2
  clear
  scroll "FUR ELISE - L. VAN BEETHOVEN"
  tempo = 6
  call play
  frame 50

  ; ---- 4. a singing smiley
  song = 3
  clear
  scroll "ODE TO JOY - L. VAN BEETHOVEN"
  for i = 0 to 255
    v = face[i]
    x = i & 15
    y = i >> 4
    led x,y,v
  next
  store
  tempo = 6
  call play
  frame 30

  ; ---- 5. Joplin with a bouncing ball
  song = 4
  clear
  scroll "THE ENTERTAINER - SCOTT JOPLIN"
  tempo = 5
  call play
  effect boxin
  goto start

; ---------------------------------------- the player
play:
  i = 0
pl1:
  if song = 0 then n = n0[i]
  if song = 0 then d = d0[i]
  if song = 1 then n = n1[i]
  if song = 1 then d = d1[i]
  if song = 2 then n = n2[i]
  if song = 2 then d = d2[i]
  if song = 3 then n = n3[i]
  if song = 3 then d = d3[i]
  if song = 4 then n = n4[i]
  if song = 4 then d = d4[i]
  if n = 255 then ret           ; end of the tune
  if n <> 0 then n = n + tr
  len = d * tempo
  g = len - 1                   ; a tiny gap between notes
  if g = 0 then g = 1
  p = pitch[n]
  beep p,g
  for f = 1 to len
    t = t + 1
    if song = 0 then call bars
    if song = 1 then call blocks
    if song = 2 then call roll
    if song = 3 then call sing
    if song = 4 then call bounce
    frame
  next
  i = i + 1
  goto pl1

; ---------------------------------------- animations
bars:                           ; equalizer bars, mirrored
  decay 16
  if f <> 1 then ret
  if n = 0 then ret
  col = n * 3
  col = col & 15
  h = n / 2
  h = h + 3
  top = 15 - h
  x = 15 - col
  for y = top to 14
    led col,y,255
    led x,y,170
  next
  led col,15,255
  led x,15,255
  ret

blocks:                         ; falling blocks, one per note
  v = t & 3
  if v = 0 then shift DOWN
  if f <> 1 then ret
  if n = 0 then ret
  x = n * 5
  x = x & 14
  k = x + 1
  v = n * 9
  v = v | 128
  led x,0,v
  led k,0,v
  led x,1,v
  led k,1,v
  ret

roll:                           ; scrolling piano roll
  v = t & 1
  if v = 0 then shift LEFT
  if n = 0 then ret
  y = 20 - n
  if y > 15 then y = 15
  v = 150
  if f = 1 then v = 255
  led 15,y,v
  ret

sing:                           ; the smiley sways and sings
  a = t * 5
  a = sin(a)
  a = a / 32
  a = a + 252                   ; -4 .. +3: a small sway
  clear
  turn a,64
  if n = 0 then ret
  v = len / 2
  if f > v then ret
  for x = 6 to 9                ; open mouth
    led x,10,0
    led x,11,255
  next
  ret

bounce:                         ; keyboard on the green row, ball hops along
  decay 60
  for x = 0 to 15
    led x,15,25
  next
  if n = 0 then ret
  col = n - 4
  col = col & 15
  led col,15,255
  k = 128 / len
  a = f * k
  v = sin(a)
  v = v - 128
  v = v / 14
  y = 14 - v
  led col,y,255
  ret

; ---------------------------------------- data

; tone byte per note: 1 = A3 ... 37 = A6
data pitch = 0,114,122,129,137,143,150,156,161,167,172,176,181,185,189,193
data pitch = 196,200,203,206,209,211,214,216,218,220,222,224,226,228,229,231
data pitch = 232,234,235,236,237,238
data n0 = 1,3,4,6,8,4,8,7,3,7,6,2,6,1,3,4
data n0 = 6,8,4,8,13,11,8,4,8,11,0,255
data d0 = 1,1,1,1,1,1,2,1,1,2,1,1,2,1,1,1
data d0 = 1,1,1,1,1,1,1,1,1,2,2,0
data n1 = 8,3,4,6,4,3,1,1,4,8,6,4,3,4,6,8
data n1 = 4,1,1,0,6,9,13,11,9,8,4,8,6,4,3,3
data n1 = 4,6,8,4,1,1,0,255
data d1 = 2,1,1,2,1,1,2,1,1,2,1,1,3,1,2,2
data d1 = 2,2,2,2,3,1,2,1,1,3,1,2,1,1,2,1
data d1 = 1,2,2,2,2,2,2,0
data n2 = 20,19,20,19,20,15,18,16,13,0,4,8,13,15,0,8
data n2 = 12,15,16,0,8,20,19,20,19,20,15,18,16,13,0,4
data n2 = 8,13,15,0,8,16,15,13,0,255
data d2 = 1,1,1,1,1,1,1,1,2,1,1,1,1,2,1,1
data d2 = 1,1,2,1,1,1,1,1,1,1,1,1,1,2,1,1
data d2 = 1,1,2,1,1,1,1,4,2,0
data n3 = 8,8,9,11,11,9,8,6,4,4,6,8,8,6,6,8
data n3 = 8,9,11,11,9,8,6,4,4,6,8,6,4,4,0,255
data d3 = 2,2,2,2,2,2,2,2,2,2,2,2,3,1,4,2
data d3 = 2,2,2,2,2,2,2,2,2,2,2,3,1,4,2,0
data n4 = 6,7,8,16,8,16,8,16,0,16,18,19,20,16,18,20
data n4 = 15,18,16,0,6,7,8,16,8,16,8,16,0,13,11,10
data n4 = 13,16,20,18,16,13,18,0,255
data d4 = 1,1,1,2,1,2,1,5,1,1,1,1,1,1,1,2
data d4 = 1,2,6,2,1,1,1,2,1,2,1,5,1,1,1,1
data d4 = 1,1,2,1,1,1,6,2,0
; the smiley from demo 2
data face = 0,0,0,0,0,0,255,255,255,255,0,0,0,0,0,0
data face = 0,0,0,0,255,255,255,255,255,255,255,255,0,0,0,0
data face = 0,0,0,255,255,30,30,30,30,30,30,255,255,0,0,0
data face = 0,0,255,30,30,30,30,30,30,30,30,30,30,255,0,0
data face = 0,255,255,30,30,255,30,30,30,30,255,30,30,255,255,0
data face = 0,255,30,30,30,255,30,30,30,30,255,30,30,30,255,0
data face = 255,255,30,30,30,30,30,30,30,30,30,30,30,30,255,255
data face = 255,255,30,110,30,30,30,30,30,30,30,30,110,30,255,255
data face = 255,255,30,30,255,30,30,30,30,30,30,255,30,30,255,255
data face = 255,255,30,30,30,255,30,30,30,30,255,30,30,30,255,255
data face = 0,255,30,30,30,30,255,255,255,255,30,30,30,30,255,0
data face = 0,255,255,30,30,30,30,30,30,30,30,30,30,255,255,0
data face = 0,0,255,30,30,30,30,30,30,30,30,30,30,255,0,0
data face = 0,0,0,255,255,30,30,30,30,30,30,255,255,0,0,0
data face = 0,0,0,0,255,255,255,255,255,255,255,255,0,0,0,0
data face = 0,0,0,0,0,0,255,255,255,255,0,0,0,0,0,0
`;

  GAMES['Z80 test (ZEXDOC)'] = `; ==========================================
;  Z80 TEST - ZEXDOC for the PETRO board
;  Tests the Z80 instructions against checksums
;  measured on a real Z80.  Each led in rows
;  11-15 is one test: dim = running,
;  bright = OK, very dim = ERROR.
;  On a real 4 MHz PETRO this takes about 3.5
;  hours; in the emulator use TURBO.
;
;  ZEXDOC Copyright (C) 1994 Frank D. Cringle,
;  GNU General Public License v2 (or later).
;  Ported to the PETRO: copied from the EPROM
;  to RAM at A000h, output to the scroll text.
;  Note: 39 tests use the original checksums of
;  a real Z80.  For the 28 tests with a memory
;  operand the checksum depends on its address
;  (0103h on CP/M, A000h here); those were
;  recomputed with the PETRO emulator, which
;  passes all 67 original ZEXDOC tests.
; ==========================================

  clear
  scroll "Z80 TEST - ZEXDOC BY FRANK D. CRINGLE"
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
asm zx_m1:  DB "ZEXDOC: ",0
asm zx_m2:  DB " TESTS, ",0
asm zx_m3:  DB " ERRORS",0
asm zx_m4:  DB "ALL OK",0
asm ZX_NUM  EQU 8180h
asm ZX_ERR  EQU 8181h

; ---------------------------------------- the exerciser itself (runs at A000h)
asm zx_rom:
asm         PHASE 0A000h
asm 	jp	z_start
asm z_msbt:	ds	14
asm z_spbt:	ds	2
asm z_start:	ld	hl,0FF00h	; PETRO: stack at the top of RAM
asm 	ld	sp,hl
asm 	ld	de,z_msg1
asm 	ld	c,9
asm 	call	z_bdos
asm 	ld	hl,z_tests
asm z_loop:	ld	a,(hl)
asm 	inc	hl
asm 	or	(hl)
asm 	jp	z,z_done
asm 	dec	hl
asm 	call	z_stt
asm 	jp	z_loop
asm z_done:	ld	de,z_msg2
asm 	ld	c,9
asm 	call	z_bdos
asm 	jp	zx_done	; PETRO: show the summary
asm z_tests:
asm 	dw	z_adc16
asm 	dw	z_add16
asm 	dw	z_add16x
asm 	dw	z_add16y
asm 	dw	z_alu8i
asm 	dw	z_alu8r
asm 	dw	z_alu8rx
asm 	dw	z_alu8x
asm 	dw	z_bitx
asm 	dw	z_bitz80
asm 	dw	z_cpd1
asm 	dw	z_cpi1
asm 	dw	z_daa
asm 	dw	z_inca
asm 	dw	z_incb
asm 	dw	z_incbc
asm 	dw	z_incc
asm 	dw	z_incd
asm 	dw	z_incde
asm 	dw	z_ince
asm 	dw	z_inch
asm 	dw	z_inchl
asm 	dw	z_incix
asm 	dw	z_inciy
asm 	dw	z_incl
asm 	dw	z_incm
asm 	dw	z_incsp
asm 	dw	z_incx
asm 	dw	z_incxh
asm 	dw	z_incxl
asm 	dw	z_incyh
asm 	dw	z_incyl
asm 	dw	z_ld161
asm 	dw	z_ld162
asm 	dw	z_ld163
asm 	dw	z_ld164
asm 	dw	z_ld165
asm 	dw	z_ld166
asm 	dw	z_ld167
asm 	dw	z_ld168
asm 	dw	z_ld16im
asm 	dw	z_ld16ix
asm 	dw	z_ld8bd
asm 	dw	z_ld8im
asm 	dw	z_ld8imx
asm 	dw	z_ld8ix1
asm 	dw	z_ld8ix2
asm 	dw	z_ld8ix3
asm 	dw	z_ld8ixy
asm 	dw	z_ld8rr
asm 	dw	z_ld8rrx
asm 	dw	z_lda
asm 	dw	z_ldd1
asm 	dw	z_ldd2
asm 	dw	z_ldi1
asm 	dw	z_ldi2
asm 	dw	z_neg
asm 	dw	z_rld
asm 	dw	z_rot8080
asm 	dw	z_rotxy
asm 	dw	z_rotz80
asm 	dw	z_srz80
asm 	dw	z_srzx
asm 	dw	z_st8ix1
asm 	dw	z_st8ix2
asm 	dw	z_st8ix3
asm 	dw	z_stabd
asm 	dw	0
asm z_adc16:	db	0c7h
asm zt_0:	db	0edh,042h
asm 	ds	zt_0+4-$,0
asm 	dw	0832ch,04f88h,0f22bh,0b339h,07e1fh,01563h
asm 	db	0d3h
asm 	db	089h
asm 	dw	0465eh
asm zt_1:	db	0,038h
asm 	ds	zt_1+4-$,0
asm 	dw	0,0,0,0f821h,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_2:	db	0
asm 	ds	zt_2+4-$,0
asm 	dw	0,0,0,-1,-1,-1
asm 	db	0d7h
asm 	db	0
asm 	dw	-1
asm 	db	0f8h,0b4h,0eah,0a9h
asm zt_3:	db	"<adc,sbc> hl,<bc,de,hl,sp>"
asm 	ds	zt_3+30-$,'.'
asm 	db	'$'
asm z_add16:	db	0c7h
asm zt_4:	db	9
asm 	ds	zt_4+4-$,0
asm 	dw	0c4a5h,0c4c7h,0d226h,0a050h,058eah,08566h
asm 	db	0c6h
asm 	db	0deh
asm 	dw	09bc9h
asm zt_5:	db	030h
asm 	ds	zt_5+4-$,0
asm 	dw	0,0,0,0f821h,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_6:	db	0
asm 	ds	zt_6+4-$,0
asm 	dw	0,0,0,-1,-1,-1
asm 	db	0d7h
asm 	db	0
asm 	dw	-1
asm 	db	089h,0fdh,0b6h,035h
asm zt_7:	db	"add hl,<bc,de,hl,sp>"
asm 	ds	zt_7+30-$,'.'
asm 	db	'$'
asm z_add16x:	db	0c7h
asm zt_8:	db	0ddh,9
asm 	ds	zt_8+4-$,0
asm 	dw	0ddach,0c294h,0635bh,033d3h,06a76h,0fa20h
asm 	db	094h
asm 	db	068h
asm 	dw	036f5h
asm zt_9:	db	0,030h
asm 	ds	zt_9+4-$,0
asm 	dw	0,0,0f821h,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_10:	db	0
asm 	ds	zt_10+4-$,0
asm 	dw	0,0,-1,0,-1,-1
asm 	db	0d7h
asm 	db	0
asm 	dw	-1
asm 	db	0c1h,033h,079h,00bh
asm zt_11:	db	"add ix,<bc,de,ix,sp>"
asm 	ds	zt_11+30-$,'.'
asm 	db	'$'
asm z_add16y:	db	0c7h
asm zt_12:	db	0fdh,9
asm 	ds	zt_12+4-$,0
asm 	dw	0c7c2h,0f407h,051c1h,03e96h,00bf4h,0510fh
asm 	db	092h
asm 	db	01eh
asm 	dw	071eah
asm zt_13:	db	0,030h
asm 	ds	zt_13+4-$,0
asm 	dw	0,0f821h,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_14:	db	0
asm 	ds	zt_14+4-$,0
asm 	dw	0,-1,0,0,-1,-1
asm 	db	0d7h
asm 	db	0
asm 	dw	-1
asm 	db	0e8h,081h,07bh,09eh
asm zt_15:	db	"add iy,<bc,de,iy,sp>"
asm 	ds	zt_15+30-$,'.'
asm 	db	'$'
asm z_alu8i:	db	0d7h
asm zt_16:	db	0c6h
asm 	ds	zt_16+4-$,0
asm 	dw	09140h,07e3ch,07a67h,0df6dh,05b61h,00b29h
asm 	db	010h
asm 	db	066h
asm 	dw	085b2h
asm zt_17:	db	038h
asm 	ds	zt_17+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	-1
asm 	dw	0
asm zt_18:	db	0,-1
asm 	ds	zt_18+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	048h,079h,093h,060h
asm zt_19:	db	"aluop a,nn"
asm 	ds	zt_19+30-$,'.'
asm 	db	'$'
asm z_alu8r:	db	0d7h
asm zt_20:	db	080h
asm 	ds	zt_20+4-$,0
asm 	dw	0c53eh,0573ah,04c4dh,z_msbt,0e309h,0a666h
asm 	db	0d0h
asm 	db	03bh
asm 	dw	0adbbh
asm zt_21:	db	03fh
asm 	ds	zt_21+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	-1
asm 	dw	0
asm zt_22:	db	0
asm 	ds	zt_22+4-$,0
asm 	dw	0ffh,0,0,0,-1,-1
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	0adh,08bh,079h,01ch	; PETRO crc (memory operand at A000h); real Z80 at 0103h: fe43b016
asm zt_23:	db	"aluop a,<b,c,d,e,h,l,(hl),a>"
asm 	ds	zt_23+30-$,'.'
asm 	db	'$'
asm z_alu8rx:	db	0d7h
asm zt_24:	db	0ddh,084h
asm 	ds	zt_24+4-$,0
asm 	dw	0d6f7h,0c76eh,0accfh,02847h,022ddh,0c035h
asm 	db	0c5h
asm 	db	038h
asm 	dw	0234bh
asm zt_25:	db	020h,039h
asm 	ds	zt_25+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	-1
asm 	dw	0
asm zt_26:	db	0
asm 	ds	zt_26+4-$,0
asm 	dw	0ffh,0,0,0,-1,-1
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	0a4h,002h,06dh,05ah
asm zt_27:	db	"aluop a,<ixh,ixl,iyh,iyl>"
asm 	ds	zt_27+30-$,'.'
asm 	db	'$'
asm z_alu8x:	db	0d7h
asm zt_28:	db	0ddh,086h,1
asm 	ds	zt_28+4-$,0
asm 	dw	090b7h,z_msbt-1,z_msbt-1,032fdh,0406eh,0c1dch
asm 	db	045h
asm 	db	06eh
asm 	dw	0e5fah
asm zt_29:	db	020h,038h
asm 	ds	zt_29+4-$,0
asm 	dw	0,1,1,0,0,0
asm 	db	0
asm 	db	-1
asm 	dw	0
asm zt_30:	db	0
asm 	ds	zt_30+4-$,0
asm 	dw	0ffh,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	00ah,077h,00ch,055h	; PETRO crc (memory operand at A000h); real Z80 at 0103h: e849676e
asm zt_31:	db	"aluop a,(<ix,iy>+1)"
asm 	ds	zt_31+30-$,'.'
asm 	db	'$'
asm z_bitx:	db	053h
asm zt_32:	db	0ddh,0cbh,1,046h
asm 	ds	zt_32+4-$,0
asm 	dw	02075h,z_msbt-1,z_msbt-1,03cfch,0a79ah,03d74h
asm 	db	051h
asm 	db	027h
asm 	dw	0ca14h
asm zt_33:	db	020h,0,0,038h
asm 	ds	zt_33+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	053h
asm 	db	0
asm 	dw	0
asm zt_34:	db	0
asm 	ds	zt_34+4-$,0
asm 	dw	0ffh,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm 	db	0aah,00fh,013h,0d4h	; PETRO crc (memory operand at A000h); real Z80 at 0103h: a8ee0867
asm zt_35:	db	"bit n,(<ix,iy>+1)"
asm 	ds	zt_35+30-$,'.'
asm 	db	'$'
asm z_bitz80:	db	053h
asm zt_36:	db	0cbh,040h
asm 	ds	zt_36+4-$,0
asm 	dw	03ef1h,09dfch,07acch,z_msbt,0be61h,07a86h
asm 	db	050h
asm 	db	024h
asm 	dw	01998h
asm zt_37:	db	0,03fh
asm 	ds	zt_37+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	053h
asm 	db	0
asm 	dw	0
asm zt_38:	db	0
asm 	ds	zt_38+4-$,0
asm 	dw	0ffh,0,0,0,-1,-1
asm 	db	0
asm 	db	-1
asm 	dw	0
asm 	db	0e1h,048h,0c1h,0a1h	; PETRO crc (memory operand at A000h); real Z80 at 0103h: 7b55e6c8
asm zt_39:	db	"bit n,<b,c,d,e,h,l,(hl),a>"
asm 	ds	zt_39+30-$,'.'
asm 	db	'$'
asm z_cpd1:	db	0d7h
asm zt_40:	db	0edh,0a9h
asm 	ds	zt_40+4-$,0
asm 	dw	0c7b6h,072b4h,018f6h,z_msbt+17,08dbdh,1
asm 	db	0c0h
asm 	db	030h
asm 	dw	094a3h
asm zt_41:	db	0,010h
asm 	ds	zt_41+4-$,0
asm 	dw	0,0,0,0,0,010
asm 	db	0
asm 	db	-1
asm 	dw	0
asm zt_42:	db	0
asm 	ds	zt_42+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	091h,0a7h,034h,00ah	; PETRO crc (memory operand at A000h); real Z80 at 0103h: a87e6cfa
asm zt_43:	db	"cpd<r>"
asm 	ds	zt_43+30-$,'.'
asm 	db	'$'
asm z_cpi1:	db	0d7h
asm zt_44:	db	0edh,0a1h
asm 	ds	zt_44+4-$,0
asm 	dw	04d48h,0af4ah,0906bh,z_msbt,04e71h,1
asm 	db	093h
asm 	db	06ah
asm 	dw	0907ch
asm zt_45:	db	0,010h
asm 	ds	zt_45+4-$,0
asm 	dw	0,0,0,0,0,010
asm 	db	0
asm 	db	-1
asm 	dw	0
asm zt_46:	db	0
asm 	ds	zt_46+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	02bh,0c1h,096h,0b1h	; PETRO crc (memory operand at A000h); real Z80 at 0103h: 06deb356
asm zt_47:	db	"cpi<r>"
asm 	ds	zt_47+30-$,'.'
asm 	db	'$'
asm z_daa:	db	0d7h
asm zt_48:	db	027h
asm 	ds	zt_48+4-$,0
asm 	dw	02141h,009fah,01d60h,0a559h,08d5bh,09079h
asm 	db	004h
asm 	db	08eh
asm 	dw	0299dh
asm zt_49:	db	018h
asm 	ds	zt_49+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	-1
asm 	dw	0
asm zt_50:	db	0
asm 	ds	zt_50+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm 	db	09bh,04bh,0a6h,075h
asm zt_51:	db	"<daa,cpl,scf,ccf>"
asm 	ds	zt_51+30-$,'.'
asm 	db	'$'
asm z_inca:	db	0d7h
asm zt_52:	db	03ch
asm 	ds	zt_52+4-$,0
asm 	dw	04adfh,0d5d8h,0e598h,08a2bh,0a7b0h,0431bh
asm 	db	044h
asm 	db	05ah
asm 	dw	0d030h
asm zt_53:	db	001h
asm 	ds	zt_53+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	-1
asm 	dw	0
asm zt_54:	db	0
asm 	ds	zt_54+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	0d1h,088h,015h,0a4h
asm zt_55:	db	"<inc,dec> a"
asm 	ds	zt_55+30-$,'.'
asm 	db	'$'
asm z_incb:	db	0d7h
asm zt_56:	db	004h
asm 	ds	zt_56+4-$,0
asm 	dw	0d623h,0432dh,07a61h,08180h,05a86h,01e85h
asm 	db	086h
asm 	db	058h
asm 	dw	09bbbh
asm zt_57:	db	001h
asm 	ds	zt_57+4-$,0
asm 	dw	0,0,0,0,0,0ff00h
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_58:	db	0
asm 	ds	zt_58+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	05fh,068h,022h,064h
asm zt_59:	db	"<inc,dec> b"
asm 	ds	zt_59+30-$,'.'
asm 	db	'$'
asm z_incbc:	db	0d7h
asm zt_60:	db	003h
asm 	ds	zt_60+4-$,0
asm 	dw	0cd97h,044abh,08dc9h,0e3e3h,011cch,0e8a4h
asm 	db	002h
asm 	db	049h
asm 	dw	02a4dh
asm zt_61:	db	008h
asm 	ds	zt_61+4-$,0
asm 	dw	0,0,0,0,0,0f821h
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_62:	db	0
asm 	ds	zt_62+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	0d2h,0aeh,03bh,0ech
asm zt_63:	db	"<inc,dec> bc"
asm 	ds	zt_63+30-$,'.'
asm 	db	'$'
asm z_incc:	db	0d7h
asm zt_64:	db	00ch
asm 	ds	zt_64+4-$,0
asm 	dw	0d789h,00935h,0055bh,09f85h,08b27h,0d208h
asm 	db	095h
asm 	db	005h
asm 	dw	00660h
asm zt_65:	db	001h
asm 	ds	zt_65+4-$,0
asm 	dw	0,0,0,0,0,0ffh
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_66:	db	0
asm 	ds	zt_66+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	0c2h,084h,055h,04ch
asm zt_67:	db	"<inc,dec> c"
asm 	ds	zt_67+30-$,'.'
asm 	db	'$'
asm z_incd:	db	0d7h
asm zt_68:	db	014h
asm 	ds	zt_68+4-$,0
asm 	dw	0a0eah,05fbah,065fbh,0981ch,038cch,0debch
asm 	db	043h
asm 	db	05ch
asm 	dw	003bdh
asm zt_69:	db	001h
asm 	ds	zt_69+4-$,0
asm 	dw	0,0,0,0,0ff00h,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_70:	db	0
asm 	ds	zt_70+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	045h,023h,0deh,010h
asm zt_71:	db	"<inc,dec> d"
asm 	ds	zt_71+30-$,'.'
asm 	db	'$'
asm z_incde:	db	0d7h
asm zt_72:	db	013h
asm 	ds	zt_72+4-$,0
asm 	dw	0342eh,0131dh,028c9h,00acah,09967h,03a2eh
asm 	db	092h
asm 	db	0f6h
asm 	dw	09d54h
asm zt_73:	db	008h
asm 	ds	zt_73+4-$,0
asm 	dw	0,0,0,0,0f821h,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_74:	db	0
asm 	ds	zt_74+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	0aeh,0c6h,0d4h,02ch
asm zt_75:	db	"<inc,dec> de"
asm 	ds	zt_75+30-$,'.'
asm 	db	'$'
asm z_ince:	db	0d7h
asm zt_76:	db	01ch
asm 	ds	zt_76+4-$,0
asm 	dw	0602fh,04c0dh,02402h,0e2f5h,0a0f4h,0a10ah
asm 	db	013h
asm 	db	032h
asm 	dw	05925h
asm zt_77:	db	001h
asm 	ds	zt_77+4-$,0
asm 	dw	0,0,0,0,0ffh,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_78:	db	0
asm 	ds	zt_78+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	0e1h,075h,0afh,0cch
asm zt_79:	db	"<inc,dec> e"
asm 	ds	zt_79+30-$,'.'
asm 	db	'$'
asm z_inch:	db	0d7h
asm zt_80:	db	024h
asm 	ds	zt_80+4-$,0
asm 	dw	01506h,0f2ebh,0e8ddh,0262bh,011a6h,0bc1ah
asm 	db	017h
asm 	db	006h
asm 	dw	02818h
asm zt_81:	db	001h
asm 	ds	zt_81+4-$,0
asm 	dw	0,0,0,0ff00h,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_82:	db	0
asm 	ds	zt_82+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	01ch,0edh,084h,07dh
asm zt_83:	db	"<inc,dec> h"
asm 	ds	zt_83+30-$,'.'
asm 	db	'$'
asm z_inchl:	db	0d7h
asm zt_84:	db	023h
asm 	ds	zt_84+4-$,0
asm 	dw	0c3f4h,007a5h,01b6dh,04f04h,0e2c2h,0822ah
asm 	db	057h
asm 	db	0e0h
asm 	dw	0c3e1h
asm zt_85:	db	008h
asm 	ds	zt_85+4-$,0
asm 	dw	0,0,0,0f821h,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_86:	db	0
asm 	ds	zt_86+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	0fch,00dh,06dh,04ah
asm zt_87:	db	"<inc,dec> hl"
asm 	ds	zt_87+30-$,'.'
asm 	db	'$'
asm z_incix:	db	0d7h
asm zt_88:	db	0ddh,023h
asm 	ds	zt_88+4-$,0
asm 	dw	0bc3ch,00d9bh,0e081h,0adfdh,09a7fh,096e5h
asm 	db	013h
asm 	db	085h
asm 	dw	00be2h
asm zt_89:	db	0,8
asm 	ds	zt_89+4-$,0
asm 	dw	0,0,0f821h,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_90:	db	0
asm 	ds	zt_90+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	0a5h,04dh,0beh,031h
asm zt_91:	db	"<inc,dec> ix"
asm 	ds	zt_91+30-$,'.'
asm 	db	'$'
asm z_inciy:	db	0d7h
asm zt_92:	db	0fdh,023h
asm 	ds	zt_92+4-$,0
asm 	dw	09402h,0637ah,03182h,0c65ah,0b2e9h,0abb4h
asm 	db	016h
asm 	db	0f2h
asm 	dw	06d05h
asm zt_93:	db	0,8
asm 	ds	zt_93+4-$,0
asm 	dw	0,0f821h,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_94:	db	0
asm 	ds	zt_94+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	050h,05dh,051h,0a3h
asm zt_95:	db	"<inc,dec> iy"
asm 	ds	zt_95+30-$,'.'
asm 	db	'$'
asm z_incl:	db	0d7h
asm zt_96:	db	02ch
asm 	ds	zt_96+4-$,0
asm 	dw	08031h,0a520h,04356h,0b409h,0f4c1h,0dfa2h
asm 	db	0d1h
asm 	db	03ch
asm 	dw	03ea2h
asm zt_97:	db	001h
asm 	ds	zt_97+4-$,0
asm 	dw	0,0,0,0ffh,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_98:	db	0
asm 	ds	zt_98+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	056h,0cdh,006h,0f3h
asm zt_99:	db	"<inc,dec> l"
asm 	ds	zt_99+30-$,'.'
asm 	db	'$'
asm z_incm:	db	0d7h
asm zt_100:	db	034h
asm 	ds	zt_100+4-$,0
asm 	dw	0b856h,00c7ch,0e53eh,z_msbt,0877eh,0da58h
asm 	db	015h
asm 	db	05ch
asm 	dw	01f37h
asm zt_101:	db	001h
asm 	ds	zt_101+4-$,0
asm 	dw	0ffh,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_102:	db	0
asm 	ds	zt_102+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	085h,059h,0f1h,06bh	; PETRO crc (memory operand at A000h); real Z80 at 0103h: b83adcef
asm zt_103:	db	"<inc,dec> (hl)"
asm 	ds	zt_103+30-$,'.'
asm 	db	'$'
asm z_incsp:	db	0d7h
asm zt_104:	db	033h
asm 	ds	zt_104+4-$,0
asm 	dw	0346fh,0d482h,0d169h,0deb6h,0a494h,0f476h
asm 	db	053h
asm 	db	002h
asm 	dw	0855bh
asm zt_105:	db	008h
asm 	ds	zt_105+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0f821h
asm zt_106:	db	0
asm 	ds	zt_106+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	05dh,0ach,0d5h,027h
asm zt_107:	db	"<inc,dec> sp"
asm 	ds	zt_107+30-$,'.'
asm 	db	'$'
asm z_incx:	db	0d7h
asm zt_108:	db	0ddh,034h,1
asm 	ds	zt_108+4-$,0
asm 	dw	0fa6eh,z_msbt-1,z_msbt-1,02c28h,08894h,05057h
asm 	db	016h
asm 	db	033h
asm 	dw	0286fh
asm zt_109:	db	020h,1
asm 	ds	zt_109+4-$,0
asm 	dw	0ffh,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_110:	db	0
asm 	ds	zt_110+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	042h,0b6h,0bfh,028h	; PETRO crc (memory operand at A000h); real Z80 at 0103h: 20581470
asm zt_111:	db	"<inc,dec> (<ix,iy>+1)"
asm 	ds	zt_111+30-$,'.'
asm 	db	'$'
asm z_incxh:	db	0d7h
asm zt_112:	db	0ddh,024h
asm 	ds	zt_112+4-$,0
asm 	dw	0b838h,0316ch,0c6d4h,03e01h,08358h,015b4h
asm 	db	081h
asm 	db	0deh
asm 	dw	04259h
asm zt_113:	db	0,1
asm 	ds	zt_113+4-$,0
asm 	dw	0,0ff00h,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_114:	db	0
asm 	ds	zt_114+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	06fh,046h,036h,062h
asm zt_115:	db	"<inc,dec> ixh"
asm 	ds	zt_115+30-$,'.'
asm 	db	'$'
asm z_incxl:	db	0d7h
asm zt_116:	db	0ddh,02ch
asm 	ds	zt_116+4-$,0
asm 	dw	04d14h,07460h,076d4h,006e7h,032a2h,0213ch
asm 	db	0d6h
asm 	db	0d7h
asm 	dw	099a5h
asm zt_117:	db	0,1
asm 	ds	zt_117+4-$,0
asm 	dw	0,0ffh,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_118:	db	0
asm 	ds	zt_118+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	002h,07bh,0efh,02ch
asm zt_119:	db	"<inc,dec> ixl"
asm 	ds	zt_119+30-$,'.'
asm 	db	'$'
asm z_incyh:	db	0d7h
asm zt_120:	db	0ddh,024h
asm 	ds	zt_120+4-$,0
asm 	dw	02836h,09f6fh,09116h,061b9h,082cbh,0e219h
asm 	db	092h
asm 	db	073h
asm 	dw	0a98ch
asm zt_121:	db	0,1
asm 	ds	zt_121+4-$,0
asm 	dw	0ff00h,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_122:	db	0
asm 	ds	zt_122+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	02dh,096h,06ch,0f3h
asm zt_123:	db	"<inc,dec> iyh"
asm 	ds	zt_123+30-$,'.'
asm 	db	'$'
asm z_incyl:	db	0d7h
asm zt_124:	db	0ddh,02ch
asm 	ds	zt_124+4-$,0
asm 	dw	0d7c6h,062d5h,0a09eh,07039h,03e7eh,09f12h
asm 	db	090h
asm 	db	0d9h
asm 	dw	0220fh
asm zt_125:	db	0,1
asm 	ds	zt_125+4-$,0
asm 	dw	0ffh,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_126:	db	0
asm 	ds	zt_126+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	0fbh,0cbh,0bah,095h
asm zt_127:	db	"<inc,dec> iyl"
asm 	ds	zt_127+30-$,'.'
asm 	db	'$'
asm z_ld161:	db	0d7h
asm zt_128:	db	0edh,04bh,low z_msbt,high z_msbt
asm 	ds	zt_128+4-$,0
asm 	dw	0f9a8h,0f559h,093a4h,0f5edh,06f96h,0d968h
asm 	db	086h
asm 	db	0e6h
asm 	dw	04bd8h
asm zt_129:	db	0,010h
asm 	ds	zt_129+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_130:	db	0
asm 	ds	zt_130+4-$,0
asm 	dw	-1,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm 	db	04dh,045h,0a9h,0ach
asm zt_131:	db	"ld <bc,de>,(nnnn)"
asm 	ds	zt_131+30-$,'.'
asm 	db	'$'
asm z_ld162:	db	0d7h
asm zt_132:	db	02ah,low z_msbt,high z_msbt
asm 	ds	zt_132+4-$,0
asm 	dw	09863h,07830h,02077h,0b1feh,0b9fah,0abb8h
asm 	db	004h
asm 	db	006h
asm 	dw	06015h
asm zt_133:	db	0
asm 	ds	zt_133+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_134:	db	0
asm 	ds	zt_134+4-$,0
asm 	dw	-1,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm 	db	05fh,097h,024h,087h
asm zt_135:	db	"ld hl,(nnnn)"
asm 	ds	zt_135+30-$,'.'
asm 	db	'$'
asm z_ld163:	db	0d7h
asm zt_136:	db	0edh,07bh,low z_msbt,high z_msbt
asm 	ds	zt_136+4-$,0
asm 	dw	08dfch,057d7h,02161h,0ca18h,0c185h,027dah
asm 	db	083h
asm 	db	01eh
asm 	dw	0f460h
asm zt_137:	db	0
asm 	ds	zt_137+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_138:	db	0
asm 	ds	zt_138+4-$,0
asm 	dw	-1,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm 	db	07ah,0ceh,0a1h,01bh
asm zt_139:	db	"ld sp,(nnnn)"
asm 	ds	zt_139+30-$,'.'
asm 	db	'$'
asm z_ld164:	db	0d7h
asm zt_140:	db	0ddh,02ah,low z_msbt,high z_msbt
asm 	ds	zt_140+4-$,0
asm 	dw	0ded7h,0a6fah,0f780h,0244ch,087deh,0bcc2h
asm 	db	016h
asm 	db	063h
asm 	dw	04c96h
asm zt_141:	db	020h
asm 	ds	zt_141+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_142:	db	0
asm 	ds	zt_142+4-$,0
asm 	dw	-1,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm 	db	085h,08bh,0f1h,06dh
asm zt_143:	db	"ld <ix,iy>,(nnnn)"
asm 	ds	zt_143+30-$,'.'
asm 	db	'$'
asm z_ld165:	db	0d7h
asm zt_144:	db	0edh,043h,low z_msbt,high z_msbt
asm 	ds	zt_144+4-$,0
asm 	dw	01f98h,0844dh,0e8ach,0c9edh,0c95dh,08f61h
asm 	db	080h
asm 	db	03fh
asm 	dw	0c7bfh
asm zt_145:	db	0,010h
asm 	ds	zt_145+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_146:	db	0
asm 	ds	zt_146+4-$,0
asm 	dw	0,0,0,0,-1,-1
asm 	db	0
asm 	db	0
asm 	dw	0
asm 	db	064h,01eh,087h,015h
asm zt_147:	db	"ld (nnnn),<bc,de>"
asm 	ds	zt_147+30-$,'.'
asm 	db	'$'
asm z_ld166:	db	0d7h
asm zt_148:	db	022h,low z_msbt,high z_msbt
asm 	ds	zt_148+4-$,0
asm 	dw	0d003h,07772h,07f53h,03f72h,064eah,0e180h
asm 	db	010h
asm 	db	02dh
asm 	dw	035e9h
asm zt_149:	db	0
asm 	ds	zt_149+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_150:	db	0
asm 	ds	zt_150+4-$,0
asm 	dw	0,0,0,-1,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm 	db	0a3h,060h,08bh,047h
asm zt_151:	db	"ld (nnnn),hl"
asm 	ds	zt_151+30-$,'.'
asm 	db	'$'
asm z_ld167:	db	0d7h
asm zt_152:	db	0edh,073h,low z_msbt,high z_msbt
asm 	ds	zt_152+4-$,0
asm 	dw	0c0dch,0d1d6h,0ed5ah,0f356h,0afdah,06ca7h
asm 	db	044h
asm 	db	09fh
asm 	dw	03f0ah
asm zt_153:	db	0
asm 	ds	zt_153+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_154:	db	0
asm 	ds	zt_154+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	-1
asm 	db	016h,058h,05fh,0d7h
asm zt_155:	db	"ld (nnnn),sp"
asm 	ds	zt_155+30-$,'.'
asm 	db	'$'
asm z_ld168:	db	0d7h
asm zt_156:	db	0ddh,022h,low z_msbt,high z_msbt
asm 	ds	zt_156+4-$,0
asm 	dw	06cc3h,00d91h,06900h,08ef8h,0e3d6h,0c3f7h
asm 	db	0c6h
asm 	db	0d9h
asm 	dw	0c2dfh
asm zt_157:	db	020h
asm 	ds	zt_157+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_158:	db	0
asm 	ds	zt_158+4-$,0
asm 	dw	0,-1,-1,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm 	db	0bah,010h,02ah,06bh
asm zt_159:	db	"ld (nnnn),<ix,iy>"
asm 	ds	zt_159+30-$,'.'
asm 	db	'$'
asm z_ld16im:	db	0d7h
asm zt_160:	db	1
asm 	ds	zt_160+4-$,0
asm 	dw	05c1ch,02d46h,08eb9h,06078h,074b1h,0b30eh
asm 	db	046h
asm 	db	0d1h
asm 	dw	030cch
asm zt_161:	db	030h
asm 	ds	zt_161+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_162:	db	0,0ffh,0ffh
asm 	ds	zt_162+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm 	db	0deh,039h,019h,069h
asm zt_163:	db	"ld <bc,de,hl,sp>,nnnn"
asm 	ds	zt_163+30-$,'.'
asm 	db	'$'
asm z_ld16ix:	db	0d7h
asm zt_164:	db	0ddh,021h
asm 	ds	zt_164+4-$,0
asm 	dw	087e8h,02006h,0bd12h,0b69bh,07253h,0a1e5h
asm 	db	051h
asm 	db	013h
asm 	dw	0f1bdh
asm zt_165:	db	020h
asm 	ds	zt_165+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_166:	db	0,0,0ffh,0ffh
asm 	ds	zt_166+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm 	db	022h,07dh,0d5h,025h
asm zt_167:	db	"ld <ix,iy>,nnnn"
asm 	ds	zt_167+30-$,'.'
asm 	db	'$'
asm z_ld8bd:	db	0d7h
asm zt_168:	db	00ah
asm 	ds	zt_168+4-$,0
asm 	dw	0b3a8h,01d2ah,07f8eh,042ach,z_msbt,z_msbt
asm 	db	0c6h
asm 	db	0b1h
asm 	dw	0ef8eh
asm zt_169:	db	010h
asm 	ds	zt_169+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_170:	db	0
asm 	ds	zt_170+4-$,0
asm 	dw	0ffh,0,0,0,0,0
asm 	db	0d7h
asm 	db	-1
asm 	dw	0
asm 	db	06fh,062h,09ah,0d1h	; PETRO crc (memory operand at A000h); real Z80 at 0103h: b0818935
asm zt_171:	db	"ld a,<(bc),(de)>"
asm 	ds	zt_171+30-$,'.'
asm 	db	'$'
asm z_ld8im:	db	0d7h
asm zt_172:	db	6
asm 	ds	zt_172+4-$,0
asm 	dw	0c407h,0f49dh,0d13dh,00339h,0de89h,07455h
asm 	db	053h
asm 	db	0c0h
asm 	dw	05509h
asm zt_173:	db	038h
asm 	ds	zt_173+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_174:	db	0
asm 	ds	zt_174+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	-1
asm 	dw	0
asm 	db	0f1h,0dah,0b5h,056h
asm zt_175:	db	"ld <b,c,d,e,h,l,(hl),a>,nn"
asm 	ds	zt_175+30-$,'.'
asm 	db	'$'
asm z_ld8imx:	db	0d7h
asm zt_176:	db	0ddh,036h,1
asm 	ds	zt_176+4-$,0
asm 	dw	01b45h,z_msbt-1,z_msbt-1,0d5c1h,061c7h,0bdc4h
asm 	db	0c0h
asm 	db	085h
asm 	dw	0cd16h
asm zt_177:	db	020h
asm 	ds	zt_177+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_178:	db	0,0,0,-1
asm 	ds	zt_178+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	-1
asm 	dw	0
asm 	db	0d1h,0cah,032h,0b6h	; PETRO crc (memory operand at A000h); real Z80 at 0103h: 26db477e
asm zt_179:	db	"ld (<ix,iy>+1),nn"
asm 	ds	zt_179+30-$,'.'
asm 	db	'$'
asm z_ld8ix1:	db	0d7h
asm zt_180:	db	0ddh,046h,1
asm 	ds	zt_180+4-$,0
asm 	dw	0d016h,z_msbt-1,z_msbt-1,04260h,07f39h,00404h
asm 	db	097h
asm 	db	04ah
asm 	dw	0d085h
asm zt_181:	db	020h,018h
asm 	ds	zt_181+4-$,0
asm 	dw	0,1,1,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_182:	db	0
asm 	ds	zt_182+4-$,0
asm 	dw	-1,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm 	db	0b9h,046h,08bh,07fh	; PETRO crc (memory operand at A000h); real Z80 at 0103h: cc1106a8
asm zt_183:	db	"ld <b,c,d,e>,(<ix,iy>+1)"
asm 	ds	zt_183+30-$,'.'
asm 	db	'$'
asm z_ld8ix2:	db	0d7h
asm zt_184:	db	0ddh,066h,1
asm 	ds	zt_184+4-$,0
asm 	dw	084e0h,z_msbt-1,z_msbt-1,09c52h,0a799h,049b6h
asm 	db	093h
asm 	db	000h
asm 	dw	0eeadh
asm zt_185:	db	020h,008h
asm 	ds	zt_185+4-$,0
asm 	dw	0,1,1,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_186:	db	0
asm 	ds	zt_186+4-$,0
asm 	dw	-1,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm 	db	06dh,0bdh,043h,0e5h	; PETRO crc (memory operand at A000h); real Z80 at 0103h: fa2a4d03
asm zt_187:	db	"ld <h,l>,(<ix,iy>+1)"
asm 	ds	zt_187+30-$,'.'
asm 	db	'$'
asm z_ld8ix3:	db	0d7h
asm zt_188:	db	0ddh,07eh,1
asm 	ds	zt_188+4-$,0
asm 	dw	0d8b6h,z_msbt-1,z_msbt-1,0c612h,0df07h,09cd0h
asm 	db	043h
asm 	db	0a6h
asm 	dw	0a0e5h
asm zt_189:	db	020h
asm 	ds	zt_189+4-$,0
asm 	dw	0,1,1,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_190:	db	0
asm 	ds	zt_190+4-$,0
asm 	dw	-1,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm 	db	09ch,06bh,0c0h,0abh	; PETRO crc (memory operand at A000h); real Z80 at 0103h: a5e9ac64
asm zt_191:	db	"ld a,(<ix,iy>+1)"
asm 	ds	zt_191+30-$,'.'
asm 	db	'$'
asm z_ld8ixy:	db	0d7h
asm zt_192:	db	0ddh,026h
asm 	ds	zt_192+4-$,0
asm 	dw	03c53h,04640h,0e179h,07711h,0c107h,01afah
asm 	db	081h
asm 	db	0adh
asm 	dw	05d9bh
asm zt_193:	db	020h,8
asm 	ds	zt_193+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_194:	db	0
asm 	ds	zt_194+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	-1
asm 	dw	0
asm 	db	024h,0e8h,082h,08bh
asm zt_195:	db	"ld <ixh,ixl,iyh,iyl>,nn"
asm 	ds	zt_195+30-$,'.'
asm 	db	'$'
asm z_ld8rr:	db	0d7h
asm zt_196:	db	040h
asm 	ds	zt_196+4-$,0
asm 	dw	072a4h,0a024h,061ach,z_msbt,082c7h,0718fh
asm 	db	097h
asm 	db	08fh
asm 	dw	0ef8eh
asm zt_197:	db	03fh
asm 	ds	zt_197+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_198:	db	0
asm 	ds	zt_198+4-$,0
asm 	dw	0ffh,0,0,0,-1,-1
asm 	db	0d7h
asm 	db	-1
asm 	dw	0
asm 	db	083h,036h,0dah,0a4h	; PETRO crc (memory operand at A000h); real Z80 at 0103h: 744b0118
asm zt_199:	db	"ld <bcdehla>,<bcdehla>"
asm 	ds	zt_199+30-$,'.'
asm 	db	'$'
asm z_ld8rrx:	db	0d7h
asm zt_200:	db	0ddh,040h
asm 	ds	zt_200+4-$,0
asm 	dw	0bcc5h,z_msbt,z_msbt,z_msbt,02fc2h,098c0h
asm 	db	083h
asm 	db	01fh
asm 	dw	03bcdh
asm zt_201:	db	020h,03fh
asm 	ds	zt_201+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_202:	db	0
asm 	ds	zt_202+4-$,0
asm 	dw	0ffh,0,0,0,-1,-1
asm 	db	0d7h
asm 	db	-1
asm 	dw	0
asm 	db	011h,015h,037h,0e0h	; PETRO crc (memory operand at A000h); real Z80 at 0103h: 478ba36b
asm zt_203:	db	"ld <bcdexya>,<bcdexya>"
asm 	ds	zt_203+30-$,'.'
asm 	db	'$'
asm z_lda:	db	0d7h
asm zt_204:	db	032h,low z_msbt,high z_msbt
asm 	ds	zt_204+4-$,0
asm 	dw	0fd68h,0f4ech,044a0h,0b543h,00653h,0cdbah
asm 	db	0d2h
asm 	db	04fh
asm 	dw	01fd8h
asm zt_205:	db	008h
asm 	ds	zt_205+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_206:	db	0
asm 	ds	zt_206+4-$,0
asm 	dw	0ffh,0,0,0,0,0
asm 	db	0d7h
asm 	db	-1
asm 	dw	0
asm 	db	0c9h,026h,02dh,0e5h
asm zt_207:	db	"ld a,(nnnn) / ld (nnnn),a"
asm 	ds	zt_207+30-$,'.'
asm 	db	'$'
asm z_ldd1:	db	0d7h
asm zt_208:	db	0edh,0a8h
asm 	ds	zt_208+4-$,0
asm 	dw	09852h,068fah,066a1h,z_msbt+3,z_msbt+1,1
asm 	db	0c1h
asm 	db	068h
asm 	dw	020b7h
asm zt_209:	db	0,010h
asm 	ds	zt_209+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_210:	db	0
asm 	ds	zt_210+4-$,0
asm 	dw	-1,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	02ah,058h,08fh,0bch	; PETRO crc (memory operand at A000h); real Z80 at 0103h: 94f42769
asm zt_211:	db	"ldd<r> (1)"
asm 	ds	zt_211+30-$,'.'
asm 	db	'$'
asm z_ldd2:	db	0d7h
asm zt_212:	db	0edh,0a8h
asm 	ds	zt_212+4-$,0
asm 	dw	0f12eh,0eb2ah,0d5bah,z_msbt+3,z_msbt+1,2
asm 	db	047h
asm 	db	0ffh
asm 	dw	0fbe4h
asm zt_213:	db	0,010h
asm 	ds	zt_213+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_214:	db	0
asm 	ds	zt_214+4-$,0
asm 	dw	-1,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	0e4h,03ch,0d6h,001h	; PETRO crc (memory operand at A000h); real Z80 at 0103h: 5a907ed4
asm zt_215:	db	"ldd<r> (2)"
asm 	ds	zt_215+30-$,'.'
asm 	db	'$'
asm z_ldi1:	db	0d7h
asm zt_216:	db	0edh,0a0h
asm 	ds	zt_216+4-$,0
asm 	dw	0fe30h,003cdh,06058h,z_msbt+2,z_msbt,1
asm 	db	004h
asm 	db	060h
asm 	dw	02688h
asm zt_217:	db	0,010h
asm 	ds	zt_217+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_218:	db	0
asm 	ds	zt_218+4-$,0
asm 	dw	-1,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	024h,011h,05eh,060h	; PETRO crc (memory operand at A000h); real Z80 at 0103h: 9abdf6b5
asm zt_219:	db	"ldi<r> (1)"
asm 	ds	zt_219+30-$,'.'
asm 	db	'$'
asm z_ldi2:	db	0d7h
asm zt_220:	db	0edh,0a0h
asm 	ds	zt_220+4-$,0
asm 	dw	04aceh,0c26eh,0b188h,z_msbt+2,z_msbt,2
asm 	db	014h
asm 	db	02dh
asm 	dw	0a39fh
asm zt_221:	db	0,010h
asm 	ds	zt_221+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_222:	db	0
asm 	ds	zt_222+4-$,0
asm 	dw	-1,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	055h,0f5h,021h,0ceh	; PETRO crc (memory operand at A000h); real Z80 at 0103h: eb59891b
asm zt_223:	db	"ldi<r> (2)"
asm 	ds	zt_223+30-$,'.'
asm 	db	'$'
asm z_neg:	db	0d7h
asm zt_224:	db	0edh,044h
asm 	ds	zt_224+4-$,0
asm 	dw	038a2h,05f6bh,0d934h,057e4h,0d2d6h,04642h
asm 	db	043h
asm 	db	05ah
asm 	dw	009cch
asm zt_225:	db	0
asm 	ds	zt_225+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	-1
asm 	dw	0
asm zt_226:	db	0
asm 	ds	zt_226+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm 	db	06ah,03ch,03bh,0bdh
asm zt_227:	db	"neg"
asm 	ds	zt_227+30-$,'.'
asm 	db	'$'
asm z_rld:	db	0d7h
asm zt_228:	db	0edh,067h
asm 	ds	zt_228+4-$,0
asm 	dw	091cbh,0c48bh,0fa62h,z_msbt,0e720h,0b479h
asm 	db	040h
asm 	db	006h
asm 	dw	08ae2h
asm zt_229:	db	0,8
asm 	ds	zt_229+4-$,0
asm 	dw	0ffh,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_230:	db	0
asm 	ds	zt_230+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	-1
asm 	dw	0
asm 	db	029h,0b0h,042h,0afh	; PETRO crc (memory operand at A000h); real Z80 at 0103h: 955ba326
asm zt_231:	db	"<rrd,rld>"
asm 	ds	zt_231+30-$,'.'
asm 	db	'$'
asm z_rot8080: db	0d7h
asm zt_232:	db	7
asm 	ds	zt_232+4-$,0
asm 	dw	0cb92h,06d43h,00a90h,0c284h,00c53h,0f50eh
asm 	db	091h
asm 	db	0ebh
asm 	dw	040fch
asm zt_233:	db	018h
asm 	ds	zt_233+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	-1
asm 	dw	0
asm zt_234:	db	0
asm 	ds	zt_234+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	025h,013h,030h,0aeh
asm zt_235:	db	"<rlca,rrca,rla,rra>"
asm 	ds	zt_235+30-$,'.'
asm 	db	'$'
asm z_rotxy:	db	0d7h
asm zt_236:	db	0ddh,0cbh,1,6
asm 	ds	zt_236+4-$,0
asm 	dw	0ddafh,z_msbt-1,z_msbt-1,0ff3ch,0dbf6h,094f4h
asm 	db	082h
asm 	db	080h
asm 	dw	061d9h
asm zt_237:	db	020h,0,0,038h
asm 	ds	zt_237+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	080h
asm 	db	0
asm 	dw	0
asm zt_238:	db	0
asm 	ds	zt_238+4-$,0
asm 	dw	0ffh,0,0,0,0,0
asm 	db	057h
asm 	db	0
asm 	dw	0
asm 	db	0fbh,075h,074h,0c0h	; PETRO crc (memory operand at A000h); real Z80 at 0103h: 713acd81
asm zt_239:	db	"shf/rot (<ix,iy>+1)"
asm 	ds	zt_239+30-$,'.'
asm 	db	'$'
asm z_rotz80:	db	0d7h
asm zt_240:	db	0cbh
asm 	ds	zt_240+4-$,0
asm 	dw	0ccebh,05d4ah,0e007h,z_msbt,01395h,030eeh
asm 	db	043h
asm 	db	078h
asm 	dw	03dadh
asm zt_241:	db	0,03fh
asm 	ds	zt_241+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	080h
asm 	db	0
asm 	dw	0
asm zt_242:	db	0
asm 	ds	zt_242+4-$,0
asm 	dw	0ffh,0,0,0,-1,-1
asm 	db	057h
asm 	db	-1
asm 	dw	0
asm 	db	077h,0c1h,053h,001h	; PETRO crc (memory operand at A000h); real Z80 at 0103h: eb604d58
asm zt_243:	db	"shf/rot <b,c,d,e,h,l,(hl),a>"
asm 	ds	zt_243+30-$,'.'
asm 	db	'$'
asm z_srz80:	db	0d7h
asm zt_244:	db	0cbh,080h
asm 	ds	zt_244+4-$,0
asm 	dw	02cd5h,097abh,039ffh,z_msbt,0d14bh,06ab2h
asm 	db	053h
asm 	db	027h
asm 	dw	0b538h
asm zt_245:	db	0,07fh
asm 	ds	zt_245+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_246:	db	0
asm 	ds	zt_246+4-$,0
asm 	dw	0ffh,0,0,0,-1,-1
asm 	db	0d7h
asm 	db	-1
asm 	dw	0
asm 	db	058h,0a1h,0dbh,0a1h	; PETRO crc (memory operand at A000h); real Z80 at 0103h: 8b57f008
asm zt_247:	db	"<set,res> n,<bcdehl(hl)a>"
asm 	ds	zt_247+30-$,'.'
asm 	db	'$'
asm z_srzx:	db	0d7h
asm zt_248:	db	0ddh,0cbh,1,086h
asm 	ds	zt_248+4-$,0
asm 	dw	0fb44h,z_msbt-1,z_msbt-1,0ba09h,068beh,032d8h
asm 	db	010h
asm 	db	05eh
asm 	dw	0a867h
asm zt_249:	db	020h,0,0,078h
asm 	ds	zt_249+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_250:	db	0
asm 	ds	zt_250+4-$,0
asm 	dw	0ffh,0,0,0,0,0
asm 	db	0d7h
asm 	db	0
asm 	dw	0
asm 	db	0e0h,0a3h,0bch,05bh	; PETRO crc (memory operand at A000h); real Z80 at 0103h: cc63f98a
asm zt_251:	db	"<set,res> n,(<ix,iy>+1)"
asm 	ds	zt_251+30-$,'.'
asm 	db	'$'
asm z_st8ix1:	db	0d7h
asm zt_252:	db	0ddh,070h,1
asm 	ds	zt_252+4-$,0
asm 	dw	0270dh,z_msbt-1,z_msbt-1,0b73ah,0887bh,099eeh
asm 	db	086h
asm 	db	070h
asm 	dw	0ca07h
asm zt_253:	db	020h,003h
asm 	ds	zt_253+4-$,0
asm 	dw	0,1,1,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_254:	db	0
asm 	ds	zt_254+4-$,0
asm 	dw	0,0,0,0,-1,-1
asm 	db	0
asm 	db	0
asm 	dw	0
asm 	db	0cch,053h,089h,07dh	; PETRO crc (memory operand at A000h); real Z80 at 0103h: 04626abf
asm zt_255:	db	"ld (<ix,iy>+1),<b,c,d,e>"
asm 	ds	zt_255+30-$,'.'
asm 	db	'$'
asm z_st8ix2:	db	0d7h
asm zt_256:	db	0ddh,074h,1
asm 	ds	zt_256+4-$,0
asm 	dw	0b664h,z_msbt-1,z_msbt-1,0e8ach,0b5f5h,0aafeh
asm 	db	012h
asm 	db	010h
asm 	dw	09566h
asm zt_257:	db	020h,001h
asm 	ds	zt_257+4-$,0
asm 	dw	0,1,1,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_258:	db	0
asm 	ds	zt_258+4-$,0
asm 	dw	0,0,0,-1,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm 	db	0fdh,08dh,086h,0d7h	; PETRO crc (memory operand at A000h); real Z80 at 0103h: 6a1a8831
asm zt_259:	db	"ld (<ix,iy>+1),<h,l>"
asm 	ds	zt_259+30-$,'.'
asm 	db	'$'
asm z_st8ix3:	db	0d7h
asm zt_260:	db	0ddh,077h,1
asm 	ds	zt_260+4-$,0
asm 	dw	067afh,z_msbt-1,z_msbt-1,04f13h,00644h,0bcd7h
asm 	db	050h
asm 	db	0ach
asm 	dw	05fafh
asm zt_261:	db	020h
asm 	ds	zt_261+4-$,0
asm 	dw	0,1,1,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_262:	db	0
asm 	ds	zt_262+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	-1
asm 	dw	0
asm 	db	0d8h,0a5h,0f1h,0b7h	; PETRO crc (memory operand at A000h); real Z80 at 0103h: ccbe5a96
asm zt_263:	db	"ld (<ix,iy>+1),a"
asm 	ds	zt_263+30-$,'.'
asm 	db	'$'
asm z_stabd:	db	0d7h
asm zt_264:	db	2
asm 	ds	zt_264+4-$,0
asm 	dw	00c3bh,0b592h,06cffh,0959eh,z_msbt,z_msbt+1
asm 	db	0c1h
asm 	db	021h
asm 	dw	0bde7h
asm zt_265:	db	018h
asm 	ds	zt_265+4-$,0
asm 	dw	0,0,0,0,0,0
asm 	db	0
asm 	db	0
asm 	dw	0
asm zt_266:	db	0
asm 	ds	zt_266+4-$,0
asm 	dw	-1,0,0,0,0,0
asm 	db	0
asm 	db	-1
asm 	dw	0
asm 	db	055h,06ch,048h,054h	; PETRO crc (memory operand at A000h); real Z80 at 0103h: 7a4c114f
asm zt_267:	db	"ld (<bc,de>),a"
asm 	ds	zt_267+30-$,'.'
asm 	db	'$'
asm z_stt:	push	hl
asm 	ld	a,(hl)
asm 	inc	hl
asm 	ld	h,(hl)
asm 	ld	l,a
asm 	ld	a,(hl)
asm 	ld	(z_flgmsk+1),a
asm 	inc	hl
asm 	push	hl
asm 	ld	de,20
asm 	add	hl,de
asm 	ld	de,z_counter
asm 	call	z_initmask
asm 	pop	hl
asm 	push	hl
asm 	ld	de,20+20
asm 	add	hl,de
asm 	ld	de,z_shifter
asm 	call	z_initmask
asm 	ld	hl,z_shifter
asm 	ld	(hl),1
asm 	pop	hl
asm 	push	hl
asm 	ld	de,z_iut
asm 	ld	bc,4
asm 	ldir
asm 	ld	de,z_msbt
asm 	ld	bc,16
asm 	ldir
asm 	ld	de,20+20+4
asm 	add	hl,de
asm 	ex	de,hl
asm 	ld	c,9
asm 	call	z_bdos
asm 	call	z_initcrc
asm z_tlp:	ld	a,(z_iut)
asm 	cp	076h
asm 	jp	z,z_tlp2
asm 	and	a,0dfh
asm 	cp	0ddh
asm 	jp	nz,z_tlp1
asm 	ld	a,(z_iut+1)
asm 	cp	076h
asm z_tlp1:	call	nz,z_test
asm z_tlp2:	call	z_count
asm 	call	nz,z_shift
asm 	pop	hl
asm 	jp	z,z_tlp3
asm 	ld	de,20+20+20
asm 	add	hl,de
asm 	call	z_cmpcrc
asm 	ld	de,z_okmsg
asm 	jp	z,z_tlpok
asm 	ld	de,z_ermsg1
asm 	ld	c,9
asm 	call	z_bdos
asm 	call	z_phex8
asm 	ld	de,z_ermsg2
asm 	ld	c,9
asm 	call	z_bdos
asm 	ld	hl,z_crcval
asm 	call	z_phex8
asm 	ld	de,z_crlf
asm z_tlpok:	ld	c,9
asm 	call	z_bdos
asm 	pop	hl
asm 	inc	hl
asm 	inc	hl
asm 	ret
asm z_tlp3:	push	hl
asm 	ld	a,1
asm 	ld	(z_cntbit),a
asm 	ld	(z_shfbit),a
asm 	ld	hl,z_counter
asm 	ld	(z_cntbyt),hl
asm 	ld	hl,z_shifter
asm 	ld	(z_shfbyt),hl
asm 	ld	b,4
asm 	pop	hl
asm 	push	hl
asm 	ld	de,z_iut
asm 	call	z_setup
asm 	ld	b,16
asm 	ld	de,z_msbt
asm 	call	z_setup
asm 	jp	z_tlp
asm z_setup:	call	z_subyte
asm 	inc	hl
asm 	dec	b
asm 	jp	nz,z_setup
asm 	ret
asm z_subyte:	push	bc
asm 	push	de
asm 	push	hl
asm 	ld	c,(hl)
asm 	ld	de,20
asm 	add	hl,de
asm 	ld	a,(hl)
asm 	cp	0
asm 	jp	z,z_subshf
asm 	ld	b,8
asm z_subclp:	rrca
asm 	push	af
asm 	ld	a,0
asm 	call	c,z_nxtcbit
asm 	xor	c
asm 	rrca
asm 	ld	c,a
asm 	pop	af
asm 	dec	b
asm 	jp	nz,z_subclp
asm 	ld	b,8
asm z_subshf:	ld	de,20
asm 	add	hl,de
asm 	ld	a,(hl)
asm 	cp	0
asm 	jp	z,z_substr
asm 	ld	b,8
asm z_sbshf1:	rrca
asm 	push	af
asm 	ld	a,0
asm 	call	c,z_nxtsbit
asm 	xor	c
asm 	rrca
asm 	ld	c,a
asm 	pop	af
asm 	dec	b
asm 	jp	nz,z_sbshf1
asm z_substr:	pop	hl
asm 	pop	de
asm 	ld	a,c
asm 	ld	(de),a
asm 	inc	de
asm 	pop	bc
asm 	ret
asm z_cntbit:	ds	1
asm z_cntbyt:	ds	2
asm z_nxtcbit: push	bc
asm 	push	hl
asm 	ld	hl,(z_cntbyt)
asm 	ld	b,(hl)
asm 	ld	hl,z_cntbit
asm 	ld	a,(hl)
asm 	ld	c,a
asm 	rlca
asm 	ld	(hl),a
asm 	cp	a,1
asm 	jp	nz,z_ncb1
asm 	ld	hl,(z_cntbyt)
asm 	inc	hl
asm 	ld	(z_cntbyt),hl
asm z_ncb1:	ld	a,b
asm 	and	c
asm 	pop	hl
asm 	pop	bc
asm 	ret	z
asm 	ld	a,1
asm 	ret
asm z_shfbit:	ds	1
asm z_shfbyt:	ds	2
asm z_nxtsbit: push	bc
asm 	push	hl
asm 	ld	hl,(z_shfbyt)
asm 	ld	b,(hl)
asm 	ld	hl,z_shfbit
asm 	ld	a,(hl)
asm 	ld	c,a
asm 	rlca
asm 	ld	(hl),a
asm 	cp	a,1
asm 	jp	nz,z_nsb1
asm 	ld	hl,(z_shfbyt)
asm 	inc	hl
asm 	ld	(z_shfbyt),hl
asm z_nsb1:	ld	a,b
asm 	and	c
asm 	pop	hl
asm 	pop	bc
asm 	ret	z
asm 	ld	a,1
asm 	ret
asm z_clrmem:	push	af
asm 	push	bc
asm 	push	de
asm 	push	hl
asm 	ld	(hl),0
asm 	ld	d,h
asm 	ld	e,l
asm 	inc	de
asm 	dec	bc
asm 	ldir
asm 	pop	hl
asm 	pop	de
asm 	pop	bc
asm 	pop	af
asm 	ret
asm z_initmask:
asm 	push	de
asm 	ex	de,hl
asm 	ld	bc,20+20
asm 	call	z_clrmem
asm 	ex	de,hl
asm 	ld	b,20
asm 	ld	c,1
asm 	ld	d,0
asm z_imlp:	ld	e,(hl)
asm z_imlp1:	ld	a,e
asm 	and	a,c
asm 	jp	z,z_imlp2
asm 	inc	d
asm z_imlp2:	ld	a,c
asm 	rlca
asm 	ld	c,a
asm 	cp	a,1
asm 	jp	nz,z_imlp1
asm 	inc	hl
asm 	dec	b
asm 	jp	nz,z_imlp
asm 	ld	a,d
asm 	and	0f8h
asm 	rrca
asm 	rrca
asm 	rrca
asm 	ld	l,a
asm 	ld	h,0
asm 	ld	a,d
asm 	and	a,7
asm 	inc	a
asm 	ld	b,a
asm 	ld	a,080h
asm z_imlp3:	rlca
asm 	dec	b
asm 	jp	nz,z_imlp3
asm 	pop	de
asm 	add	hl,de
asm 	ld	de,20
asm 	add	hl,de
asm 	ld	(hl),a
asm 	ret
asm z_count:	push	bc
asm 	push	de
asm 	push	hl
asm 	ld	hl,z_counter
asm 	ld	de,20
asm 	ex	de,hl
asm 	add	hl,de
asm 	ex	de,hl
asm z_cntlp:	inc	(hl)
asm 	ld	a,(hl)
asm 	cp	0
asm 	jp	z,z_cntlp1
asm 	ld	b,a
asm 	ld	a,(de)
asm 	and	a,b
asm 	jp	z,z_cntend
asm 	ld	(hl),0
asm z_cntend:	pop	bc
asm 	pop	de
asm 	pop	hl
asm 	ret
asm z_cntlp1:	inc	hl
asm 	inc	de
asm 	jp	z_cntlp
asm z_shift:	push	bc
asm 	push	de
asm 	push	hl
asm 	ld	hl,z_shifter
asm 	ld	de,20
asm 	ex	de,hl
asm 	add	hl,de
asm 	ex	de,hl
asm z_shflp:	ld	a,(hl)
asm 	or	a
asm 	jp	z,z_shflp1
asm 	ld	b,a
asm 	ld	a,(de)
asm 	and	b
asm 	jp	nz,z_shlpe
asm 	ld	a,b
asm 	rlca
asm 	cp	a,1
asm 	jp	nz,z_shflp2
asm 	ld	(hl),0
asm 	inc	hl
asm 	inc	de
asm z_shflp2:	ld	(hl),a
asm 	xor	a
asm z_shlpe:	pop	hl
asm 	pop	de
asm 	pop	bc
asm 	ret
asm z_shflp1:	inc	hl
asm 	inc	de
asm 	jp	z_shflp
asm z_counter: ds	2*20
asm z_shifter: ds	2*20
asm z_test:	push	af
asm 	push	bc
asm 	push	de
asm 	push	hl
asm 	di
asm 	ld	(z_spsav),sp
asm 	ld	sp,z_msbt+2
asm 	pop	iy
asm 	pop	ix
asm 	pop	hl
asm 	pop	de
asm 	pop	bc
asm 	pop	af
asm 	ld	sp,(z_spbt)
asm z_iut:	ds	4
asm 	ld	(z_spat),sp
asm 	ld	sp,z_spat
asm 	push	af
asm 	push	bc
asm 	push	de
asm 	push	hl
asm 	push	ix
asm 	push	iy
asm 	ld	sp,(z_spsav)
asm 	ei
asm 	ld	hl,(z_msbt)
asm 	ld	(z_msat),hl
asm 	ld	hl,z_flgsat
asm 	ld	a,(hl)
asm z_flgmsk:	and	a,0d7h
asm 	ld	(hl),a
asm 	ld	b,16
asm 	ld	de,z_msat
asm 	ld	hl,z_crcval
asm z_tcrc:	ld	a,(de)
asm 	inc	de
asm 	call	z_updcrc
asm 	dec	b
asm 	jp	nz,z_tcrc
asm 	pop	hl
asm 	pop	de
asm 	pop	bc
asm 	pop	af
asm 	ret
asm z_msat:	ds	14
asm z_spat:	ds	2
asm z_flgsat:	equ	z_spat-2
asm z_spsav:	ds	2
asm z_hexstr:	ld	a,(hl)
asm 	call	z_phex2
asm 	inc	hl
asm 	dec	b
asm 	jp	nz,z_hexstr
asm 	ret
asm z_phex8:	push	af
asm 	push	bc
asm 	push	hl
asm 	ld	b,4
asm z_ph8lp:	ld	a,(hl)
asm 	call	z_phex2
asm 	inc	hl
asm 	dec	b
asm 	jp	nz,z_ph8lp
asm 	pop	hl
asm 	pop	bc
asm 	pop	af
asm 	ret
asm z_phex2:	push	af
asm 	rrca
asm 	rrca
asm 	rrca
asm 	rrca
asm 	call	z_phex1
asm 	pop	af
asm z_phex1:	push	af
asm 	push	bc
asm 	push	de
asm 	push	hl
asm 	and	a,0fh
asm 	cp	a,10
asm 	jp	c,z_ph11
asm 	add	a,'a'-'9'-1
asm z_ph11:	add	a,'0'
asm 	ld	e,a
asm 	ld	c,2
asm 	call	z_bdos
asm 	pop	hl
asm 	pop	de
asm 	pop	bc
asm 	pop	af
asm 	ret
asm z_bdos:	push	af
asm 	push	bc
asm 	push	de
asm 	push	hl
asm 	call	zx_con	; PETRO: console = scroll text
asm 	pop	hl
asm 	pop	de
asm 	pop	bc
asm 	pop	af
asm 	ret
asm z_msg1:	db	"Z80 instruction exerciser",10,13,'$'
asm z_msg2:	db	"Tests complete$"
asm z_okmsg:	db	"  OK",10,13,'$'
asm z_ermsg1:	db	"  ERROR **** crc expected:$"
asm z_ermsg2:	db	" found:$"
asm z_crlf:	db	10,13,'$'
asm z_cmpcrc:	push	bc
asm 	push	de
asm 	push	hl
asm 	ld	de,z_crcval
asm 	ld	b,4
asm z_cclp:	ld	a,(de)
asm 	cp	a,(hl)
asm 	jp	nz,z_cce
asm 	inc	hl
asm 	inc	de
asm 	dec	b
asm 	jp	nz,z_cclp
asm z_cce:	pop	hl
asm 	pop	de
asm 	pop	bc
asm 	ret
asm z_updcrc:	push	af
asm 	push	bc
asm 	push	de
asm 	push	hl
asm 	push	hl
asm 	ld	de,3
asm 	add	hl,de
asm 	xor	a,(hl)
asm 	ld	l,a
asm 	ld	h,0
asm 	add	hl,hl
asm 	add	hl,hl
asm 	ex	de,hl
asm 	ld	hl,z_crctab
asm 	add	hl,de
asm 	ex	de,hl
asm 	pop	hl
asm 	ld	bc,4
asm z_crclp:	ld	a,(de)
asm 	xor	a,b
asm 	ld	b,(hl)
asm 	ld	(hl),a
asm 	inc	de
asm 	inc	hl
asm 	dec	c
asm 	jp	nz,z_crclp
asm 	pop	hl
asm 	pop	de
asm 	pop	bc
asm 	pop	af
asm 	ret
asm z_initcrc:push	af
asm 	push	bc
asm 	push	hl
asm 	ld	hl,z_crcval
asm 	ld	a,0ffh
asm 	ld	b,4
asm z_icrclp:	ld	(hl),a
asm 	inc	hl
asm 	dec	b
asm 	jp	nz,z_icrclp
asm 	pop	hl
asm 	pop	bc
asm 	pop	af
asm 	ret
asm z_crcval:	ds	4
asm z_crctab:	db	000h,000h,000h,000h
asm 	db	077h,007h,030h,096h
asm 	db	0eeh,00eh,061h,02ch
asm 	db	099h,009h,051h,0bah
asm 	db	007h,06dh,0c4h,019h
asm 	db	070h,06ah,0f4h,08fh
asm 	db	0e9h,063h,0a5h,035h
asm 	db	09eh,064h,095h,0a3h
asm 	db	00eh,0dbh,088h,032h
asm 	db	079h,0dch,0b8h,0a4h
asm 	db	0e0h,0d5h,0e9h,01eh
asm 	db	097h,0d2h,0d9h,088h
asm 	db	009h,0b6h,04ch,02bh
asm 	db	07eh,0b1h,07ch,0bdh
asm 	db	0e7h,0b8h,02dh,007h
asm 	db	090h,0bfh,01dh,091h
asm 	db	01dh,0b7h,010h,064h
asm 	db	06ah,0b0h,020h,0f2h
asm 	db	0f3h,0b9h,071h,048h
asm 	db	084h,0beh,041h,0deh
asm 	db	01ah,0dah,0d4h,07dh
asm 	db	06dh,0ddh,0e4h,0ebh
asm 	db	0f4h,0d4h,0b5h,051h
asm 	db	083h,0d3h,085h,0c7h
asm 	db	013h,06ch,098h,056h
asm 	db	064h,06bh,0a8h,0c0h
asm 	db	0fdh,062h,0f9h,07ah
asm 	db	08ah,065h,0c9h,0ech
asm 	db	014h,001h,05ch,04fh
asm 	db	063h,006h,06ch,0d9h
asm 	db	0fah,00fh,03dh,063h
asm 	db	08dh,008h,00dh,0f5h
asm 	db	03bh,06eh,020h,0c8h
asm 	db	04ch,069h,010h,05eh
asm 	db	0d5h,060h,041h,0e4h
asm 	db	0a2h,067h,071h,072h
asm 	db	03ch,003h,0e4h,0d1h
asm 	db	04bh,004h,0d4h,047h
asm 	db	0d2h,00dh,085h,0fdh
asm 	db	0a5h,00ah,0b5h,06bh
asm 	db	035h,0b5h,0a8h,0fah
asm 	db	042h,0b2h,098h,06ch
asm 	db	0dbh,0bbh,0c9h,0d6h
asm 	db	0ach,0bch,0f9h,040h
asm 	db	032h,0d8h,06ch,0e3h
asm 	db	045h,0dfh,05ch,075h
asm 	db	0dch,0d6h,00dh,0cfh
asm 	db	0abh,0d1h,03dh,059h
asm 	db	026h,0d9h,030h,0ach
asm 	db	051h,0deh,000h,03ah
asm 	db	0c8h,0d7h,051h,080h
asm 	db	0bfh,0d0h,061h,016h
asm 	db	021h,0b4h,0f4h,0b5h
asm 	db	056h,0b3h,0c4h,023h
asm 	db	0cfh,0bah,095h,099h
asm 	db	0b8h,0bdh,0a5h,00fh
asm 	db	028h,002h,0b8h,09eh
asm 	db	05fh,005h,088h,008h
asm 	db	0c6h,00ch,0d9h,0b2h
asm 	db	0b1h,00bh,0e9h,024h
asm 	db	02fh,06fh,07ch,087h
asm 	db	058h,068h,04ch,011h
asm 	db	0c1h,061h,01dh,0abh
asm 	db	0b6h,066h,02dh,03dh
asm 	db	076h,0dch,041h,090h
asm 	db	001h,0dbh,071h,006h
asm 	db	098h,0d2h,020h,0bch
asm 	db	0efh,0d5h,010h,02ah
asm 	db	071h,0b1h,085h,089h
asm 	db	006h,0b6h,0b5h,01fh
asm 	db	09fh,0bfh,0e4h,0a5h
asm 	db	0e8h,0b8h,0d4h,033h
asm 	db	078h,007h,0c9h,0a2h
asm 	db	00fh,000h,0f9h,034h
asm 	db	096h,009h,0a8h,08eh
asm 	db	0e1h,00eh,098h,018h
asm 	db	07fh,06ah,00dh,0bbh
asm 	db	008h,06dh,03dh,02dh
asm 	db	091h,064h,06ch,097h
asm 	db	0e6h,063h,05ch,001h
asm 	db	06bh,06bh,051h,0f4h
asm 	db	01ch,06ch,061h,062h
asm 	db	085h,065h,030h,0d8h
asm 	db	0f2h,062h,000h,04eh
asm 	db	06ch,006h,095h,0edh
asm 	db	01bh,001h,0a5h,07bh
asm 	db	082h,008h,0f4h,0c1h
asm 	db	0f5h,00fh,0c4h,057h
asm 	db	065h,0b0h,0d9h,0c6h
asm 	db	012h,0b7h,0e9h,050h
asm 	db	08bh,0beh,0b8h,0eah
asm 	db	0fch,0b9h,088h,07ch
asm 	db	062h,0ddh,01dh,0dfh
asm 	db	015h,0dah,02dh,049h
asm 	db	08ch,0d3h,07ch,0f3h
asm 	db	0fbh,0d4h,04ch,065h
asm 	db	04dh,0b2h,061h,058h
asm 	db	03ah,0b5h,051h,0ceh
asm 	db	0a3h,0bch,000h,074h
asm 	db	0d4h,0bbh,030h,0e2h
asm 	db	04ah,0dfh,0a5h,041h
asm 	db	03dh,0d8h,095h,0d7h
asm 	db	0a4h,0d1h,0c4h,06dh
asm 	db	0d3h,0d6h,0f4h,0fbh
asm 	db	043h,069h,0e9h,06ah
asm 	db	034h,06eh,0d9h,0fch
asm 	db	0adh,067h,088h,046h
asm 	db	0dah,060h,0b8h,0d0h
asm 	db	044h,004h,02dh,073h
asm 	db	033h,003h,01dh,0e5h
asm 	db	0aah,00ah,04ch,05fh
asm 	db	0ddh,00dh,07ch,0c9h
asm 	db	050h,005h,071h,03ch
asm 	db	027h,002h,041h,0aah
asm 	db	0beh,00bh,010h,010h
asm 	db	0c9h,00ch,020h,086h
asm 	db	057h,068h,0b5h,025h
asm 	db	020h,06fh,085h,0b3h
asm 	db	0b9h,066h,0d4h,009h
asm 	db	0ceh,061h,0e4h,09fh
asm 	db	05eh,0deh,0f9h,00eh
asm 	db	029h,0d9h,0c9h,098h
asm 	db	0b0h,0d0h,098h,022h
asm 	db	0c7h,0d7h,0a8h,0b4h
asm 	db	059h,0b3h,03dh,017h
asm 	db	02eh,0b4h,00dh,081h
asm 	db	0b7h,0bdh,05ch,03bh
asm 	db	0c0h,0bah,06ch,0adh
asm 	db	0edh,0b8h,083h,020h
asm 	db	09ah,0bfh,0b3h,0b6h
asm 	db	003h,0b6h,0e2h,00ch
asm 	db	074h,0b1h,0d2h,09ah
asm 	db	0eah,0d5h,047h,039h
asm 	db	09dh,0d2h,077h,0afh
asm 	db	004h,0dbh,026h,015h
asm 	db	073h,0dch,016h,083h
asm 	db	0e3h,063h,00bh,012h
asm 	db	094h,064h,03bh,084h
asm 	db	00dh,06dh,06ah,03eh
asm 	db	07ah,06ah,05ah,0a8h
asm 	db	0e4h,00eh,0cfh,00bh
asm 	db	093h,009h,0ffh,09dh
asm 	db	00ah,000h,0aeh,027h
asm 	db	07dh,007h,09eh,0b1h
asm 	db	0f0h,00fh,093h,044h
asm 	db	087h,008h,0a3h,0d2h
asm 	db	01eh,001h,0f2h,068h
asm 	db	069h,006h,0c2h,0feh
asm 	db	0f7h,062h,057h,05dh
asm 	db	080h,065h,067h,0cbh
asm 	db	019h,06ch,036h,071h
asm 	db	06eh,06bh,006h,0e7h
asm 	db	0feh,0d4h,01bh,076h
asm 	db	089h,0d3h,02bh,0e0h
asm 	db	010h,0dah,07ah,05ah
asm 	db	067h,0ddh,04ah,0cch
asm 	db	0f9h,0b9h,0dfh,06fh
asm 	db	08eh,0beh,0efh,0f9h
asm 	db	017h,0b7h,0beh,043h
asm 	db	060h,0b0h,08eh,0d5h
asm 	db	0d6h,0d6h,0a3h,0e8h
asm 	db	0a1h,0d1h,093h,07eh
asm 	db	038h,0d8h,0c2h,0c4h
asm 	db	04fh,0dfh,0f2h,052h
asm 	db	0d1h,0bbh,067h,0f1h
asm 	db	0a6h,0bch,057h,067h
asm 	db	03fh,0b5h,006h,0ddh
asm 	db	048h,0b2h,036h,04bh
asm 	db	0d8h,00dh,02bh,0dah
asm 	db	0afh,00ah,01bh,04ch
asm 	db	036h,003h,04ah,0f6h
asm 	db	041h,004h,07ah,060h
asm 	db	0dfh,060h,0efh,0c3h
asm 	db	0a8h,067h,0dfh,055h
asm 	db	031h,06eh,08eh,0efh
asm 	db	046h,069h,0beh,079h
asm 	db	0cbh,061h,0b3h,08ch
asm 	db	0bch,066h,083h,01ah
asm 	db	025h,06fh,0d2h,0a0h
asm 	db	052h,068h,0e2h,036h
asm 	db	0cch,00ch,077h,095h
asm 	db	0bbh,00bh,047h,003h
asm 	db	022h,002h,016h,0b9h
asm 	db	055h,005h,026h,02fh
asm 	db	0c5h,0bah,03bh,0beh
asm 	db	0b2h,0bdh,00bh,028h
asm 	db	02bh,0b4h,05ah,092h
asm 	db	05ch,0b3h,06ah,004h
asm 	db	0c2h,0d7h,0ffh,0a7h
asm 	db	0b5h,0d0h,0cfh,031h
asm 	db	02ch,0d9h,09eh,08bh
asm 	db	05bh,0deh,0aeh,01dh
asm 	db	09bh,064h,0c2h,0b0h
asm 	db	0ech,063h,0f2h,026h
asm 	db	075h,06ah,0a3h,09ch
asm 	db	002h,06dh,093h,00ah
asm 	db	09ch,009h,006h,0a9h
asm 	db	0ebh,00eh,036h,03fh
asm 	db	072h,007h,067h,085h
asm 	db	005h,000h,057h,013h
asm 	db	095h,0bfh,04ah,082h
asm 	db	0e2h,0b8h,07ah,014h
asm 	db	07bh,0b1h,02bh,0aeh
asm 	db	00ch,0b6h,01bh,038h
asm 	db	092h,0d2h,08eh,09bh
asm 	db	0e5h,0d5h,0beh,00dh
asm 	db	07ch,0dch,0efh,0b7h
asm 	db	00bh,0dbh,0dfh,021h
asm 	db	086h,0d3h,0d2h,0d4h
asm 	db	0f1h,0d4h,0e2h,042h
asm 	db	068h,0ddh,0b3h,0f8h
asm 	db	01fh,0dah,083h,06eh
asm 	db	081h,0beh,016h,0cdh
asm 	db	0f6h,0b9h,026h,05bh
asm 	db	06fh,0b0h,077h,0e1h
asm 	db	018h,0b7h,047h,077h
asm 	db	088h,008h,05ah,0e6h
asm 	db	0ffh,00fh,06ah,070h
asm 	db	066h,006h,03bh,0cah
asm 	db	011h,001h,00bh,05ch
asm 	db	08fh,065h,09eh,0ffh
asm 	db	0f8h,062h,0aeh,069h
asm 	db	061h,06bh,0ffh,0d3h
asm 	db	016h,06ch,0cfh,045h
asm 	db	0a0h,00ah,0e2h,078h
asm 	db	0d7h,00dh,0d2h,0eeh
asm 	db	04eh,004h,083h,054h
asm 	db	039h,003h,0b3h,0c2h
asm 	db	0a7h,067h,026h,061h
asm 	db	0d0h,060h,016h,0f7h
asm 	db	049h,069h,047h,04dh
asm 	db	03eh,06eh,077h,0dbh
asm 	db	0aeh,0d1h,06ah,04ah
asm 	db	0d9h,0d6h,05ah,0dch
asm 	db	040h,0dfh,00bh,066h
asm 	db	037h,0d8h,03bh,0f0h
asm 	db	0a9h,0bch,0aeh,053h
asm 	db	0deh,0bbh,09eh,0c5h
asm 	db	047h,0b2h,0cfh,07fh
asm 	db	030h,0b5h,0ffh,0e9h
asm 	db	0bdh,0bdh,0f2h,01ch
asm 	db	0cah,0bah,0c2h,08ah
asm 	db	053h,0b3h,093h,030h
asm 	db	024h,0b4h,0a3h,0a6h
asm 	db	0bah,0d0h,036h,005h
asm 	db	0cdh,0d7h,006h,093h
asm 	db	054h,0deh,057h,029h
asm 	db	023h,0d9h,067h,0bfh
asm 	db	0b3h,066h,07ah,02eh
asm 	db	0c4h,061h,04ah,0b8h
asm 	db	05dh,068h,01bh,002h
asm 	db	02ah,06fh,02bh,094h
asm 	db	0b4h,00bh,0beh,037h
asm 	db	0c3h,00ch,08eh,0a1h
asm 	db	05ah,005h,0dfh,01bh
asm 	db	02dh,002h,0efh,08dh
asm         DEPHASE
asm zx_end:

`;

  GAMES['Hello world'] = `; the smallest PETRO program
start:
  scroll "HELLO ROBIN!"
  effect boxout
  waitkey
  burst 7,7
  goto start
`;

  GAMES['Key tester (low level)'] = `; key tester written with the low level primitives
; cmp + jz / jnz, like the original 90s macros
var k

loop:
  frame
  decay 30
  k = key(UP)
  cmp k,0
  jz noup
  led 7,3,255
  led 8,3,255
noup:
  k = key(DOWN)
  cmp k,0
  jz nodown
  led 7,12,255
  led 8,12,255
nodown:
  k = key(LEFT)
  cmp k,0
  jz noleft
  led 3,7,255
  led 3,8,255
noleft:
  k = key(RIGHT)
  cmp k,0
  jz noright
  led 12,7,255
  led 12,8,255
noright:
  k = key(FIRE)
  cmp k,1
  jnz loop
  burst 7,7
  beep 200,3
  goto loop
`;

  G.PetroGames = GAMES;
  if (typeof module !== 'undefined') module.exports = GAMES;
})(typeof window !== 'undefined' ? window : globalThis);
