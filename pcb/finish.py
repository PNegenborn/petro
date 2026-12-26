import pcbnew, sys
b = pcbnew.LoadBoard(sys.argv[1])
mm = pcbnew.FromMM
# remove exact duplicates of the fixed matrix tracks
seen = set(); dup = 0
for t in list(b.GetTracks()):
    if t.Type() != pcbnew.PCB_TRACE_T: continue
    k = (min((t.GetStart().x, t.GetStart().y), (t.GetEnd().x, t.GetEnd().y)), max((t.GetStart().x, t.GetStart().y), (t.GetEnd().x, t.GetEnd().y)), t.GetLayer(), t.GetNetCode())
    if k in seen: b.Remove(t); dup += 1
    else: seen.add(k)
print('duplicates removed', dup)
gnd = b.FindNet('GND')
W, H = 250.0, 256.0
for layer in (pcbnew.F_Cu, pcbnew.B_Cu):
    z = pcbnew.ZONE(b)
    z.SetLayer(layer); z.SetNet(gnd)
    z.SetLocalClearance(mm(0.4)); z.SetMinThickness(mm(0.3))
    z.SetPadConnection(pcbnew.ZONE_CONNECTION_THERMAL)
    z.SetThermalReliefGap(mm(0.4)); z.SetThermalReliefSpokeWidth(mm(0.5))
    z.SetIslandRemovalMode(pcbnew.ISLAND_REMOVAL_MODE_ALWAYS)
    ol = z.Outline(); ol.NewOutline()
    for x, y in [(0.6, 0.6), (W - 0.6, 0.6), (W - 0.6, H - 0.6), (0.6, H - 0.6)]:
        ol.Append(mm(x), mm(y))
    b.Add(z)
for d in b.GetDrawings():
    if isinstance(d, pcbnew.PCB_TEXT) and d.GetText().startswith('JP1 JP2'):
        d.SetText('JP1/JP2  1-2: 27C256   2-3: AT28C256'); d.SetPosition(pcbnew.VECTOR2I(mm(233.0), mm(97.0)))
        d.SetTextSize(pcbnew.VECTOR2I(mm(0.8), mm(0.8))); d.SetTextThickness(mm(0.13))
for ref, pad in [('U11', '8'), ('C4', '2'), ('U9', '18')]:
    for p in b.FindFootprintByReference(ref).Pads():
        if p.GetNumber() == pad: p.SetZoneConnection(pcbnew.ZONE_CONNECTION_FULL)
filler = pcbnew.ZONE_FILLER(b); filler.Fill(b.Zones())
pcbnew.SaveBoard(sys.argv[2], b)
print('zones filled')
