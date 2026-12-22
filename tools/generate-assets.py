#!/usr/bin/env python3
"""TIDEBREAK 0.0.3.9 asset generator — deterministic, original storybook-reef art.

Emits every SVG under assets/. Existing atlases keep their exact filenames,
viewBox dimensions and cell layouts so js/game.js sampling is unchanged:
  tide-spirit-sheet-v2.svg 768x64  12 frames x 64 (0 idle 1 blink 2-5 run
                                   6 rise 7 fall/wall 8 dash 9 land
                                   10 apex/celebrate 11 swim)
  tide-spirit-sheet.svg    704x64  first 11 frames of the same sheet
  reef-tiles.svg           512x64  4 variants x 128 (game samples top 128x32;
                                   0 reef 1 float 2 glass 3 seal)
  reef-props.svg           512x160 4 cells x 128
  hazard-atlas.svg         256x96  4 cells x 64 (0 spikes 1-3 drones)
  drift-environment-atlas.svg 1024x192 8 cells x 128
New atlases document their own layouts in an SVG comment at the top.
Run: python3 tools/generate-assets.py   (writes into ../assets)
"""
import math, os, random

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
rng = random.Random(39039)  # fixed seed: byte-identical output every run

# ---- shared palette: deep blue-green foundations, warm storybook accents ----
DEEP, TEAL_D, TEAL, AQUA, AQUA_L, FOAM = "#0b2e3a", "#0e4a56", "#17707c", "#2fb3a6", "#6fe0cb", "#c9f5e3"
PEARL, SAND, SAND_D = "#fff6e0", "#f6dcA6".lower(), "#dfae6d"
CORAL, CORAL_D, ORANGE = "#ff8fa3", "#e85d7d", "#ff9e5e"
BRASS, BRASS_D = "#e3b45c", "#a9762f"
KELP, KELP_L = "#2e8f66", "#5cb87f"
INK = "#12333d"  # soft outline colour, never pure black

def svg(w, h, defs, body, comment=""):
    c = f"<!-- {comment} -->\n" if comment else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
            f'viewBox="0 0 {w} {h}">\n{c}<defs>{defs}</defs>\n{body}\n</svg>\n')

def lg(id_, stops, x1=0, y1=0, x2=0, y2=1):
    s = "".join(f'<stop offset="{o}" stop-color="{c}"{f" stop-opacity={chr(34)}{a}{chr(34)}" if a is not None else ""}/>'
                for o, c, a in [(s[0], s[1], s[2] if len(s) > 2 else None) for s in stops])
    return f'<linearGradient id="{id_}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{s}</linearGradient>'

def rg(id_, stops, cx=.5, cy=.5, r=.5):
    s = "".join(f'<stop offset="{o}" stop-color="{c}"{f" stop-opacity={chr(34)}{a}{chr(34)}" if a is not None else ""}/>'
                for o, c, a in [(s[0], s[1], s[2] if len(s) > 2 else None) for s in stops])
    return f'<radialGradient id="{id_}" cx="{cx}" cy="{cy}" r="{r}">{s}</radialGradient>'

def sparkle(x, y, r, fill=PEARL, op=.95):
    k = r * .22
    return (f'<path d="M{x} {y-r} Q{x+k} {y-k} {x+r} {y} Q{x+k} {y+k} {x} {y+r} '
            f'Q{x-k} {y+k} {x-r} {y} Q{x-k} {y-k} {x} {y-r}Z" fill="{fill}" opacity="{op}"/>')

def bubble(x, y, r, op=.55):
    return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="#dffcf2" fill-opacity=".14" '
            f'stroke="#eafff6" stroke-opacity="{op}" stroke-width="1.1"/>'
            f'<circle cx="{x-r*.35:.1f}" cy="{y-r*.4:.1f}" r="{max(.7,r*.22):.1f}" fill="#ffffff" opacity=".85"/>')

def speckles(x, y, w, h, n, colours, rmax=2.2, op=.5):
    out = []
    for _ in range(n):
        out.append(f'<circle cx="{x+rng.random()*w:.1f}" cy="{y+rng.random()*h:.1f}" '
                   f'r="{.6+rng.random()*rmax:.1f}" fill="{rng.choice(colours)}" opacity="{op*rng.uniform(.4,1):.2f}"/>')
    return "".join(out)

def kelp_strand(x, ybase, height, lean, width, colour, leaf_colour=None):
    """One swaying kelp strand with oval leaves, anchored at (x, ybase)."""
    tipx, tipy = x + lean, ybase - height
    midx, midy = x + lean * .35, ybase - height * .55
    out = [f'<path d="M{x} {ybase} Q{midx} {midy} {tipx} {tipy}" fill="none" stroke="{colour}" '
           f'stroke-width="{width}" stroke-linecap="round"/>']
    for i in range(4):
        t = .22 + i * .2
        px = (1-t)**2*x + 2*(1-t)*t*midx + t*t*tipx
        py = (1-t)**2*ybase + 2*(1-t)*t*midy + t*t*tipy
        side = 1 if i % 2 == 0 else -1
        lx, ly = px + side * (10 + 4 * math.sin(i * 2.1)), py - 6
        out.append(f'<path d="M{px:.1f} {py:.1f} Q{px+side*7:.1f} {py-8:.1f} {lx:.1f} {ly:.1f} '
                   f'Q{px+side*5:.1f} {py+3:.1f} {px:.1f} {py:.1f}Z" fill="{leaf_colour or colour}" opacity=".92"/>')
    return "".join(out)

def coral_branch(x, ybase, height, colour, tip, spread=1.0, width=5):
    """Branching staghorn coral from a base point."""
    def branch(bx, by, ang, length, w, depth):
        ex, ey = bx + math.sin(ang) * length, by - math.cos(ang) * length
        mx, my = bx + math.sin(ang) * length * .5 + math.cos(ang) * 2, by - math.cos(ang) * length * .5
        s = (f'<path d="M{bx:.1f} {by:.1f} Q{mx:.1f} {my:.1f} {ex:.1f} {ey:.1f}" fill="none" '
             f'stroke="{colour}" stroke-width="{w:.1f}" stroke-linecap="round"/>'
             f'<circle cx="{ex:.1f}" cy="{ey:.1f}" r="{max(1.6,w*.42):.1f}" fill="{tip}"/>')
        if depth:
            s += branch(ex, ey, ang - .55 * spread, length * .68, w * .72, depth - 1)
            s += branch(ex, ey, ang + .5 * spread, length * .62, w * .7, depth - 1)
        return s
    return branch(x, ybase, -.12, height * .45, width, 2) + branch(x + 3, ybase, .3, height * .36, width * .8, 2)

def write(name, content):
    os.makedirs(ROOT, exist_ok=True)
    with open(os.path.join(ROOT, name), "w") as f:
        f.write(content)
    print("wrote", name, len(content))

# ============================ PLAYER: tide-spirit ============================
# Cute hooded traveller-spirit: aqua hood-cloak, pearl face, coral scarf,
# brass tide-gem clasp, fin arms, warm sand feet. Brightest thing on screen.
PLAYER_DEFS = (
    lg("hood", [(0, "#8ff0d8"), (.35, "#35b8a8"), (.75, "#17707c"), (1, "#0e4a56")], 0, 0, .7, 1)
    + lg("cloak", [(0, "#4fd0ba"), (.55, "#1d8a8c"), (1, "#0e4a56")], 0, 0, .5, 1)
    + rg("face", [(0, "#fffdf4"), (.7, "#fff1d2"), (1, "#f3d9a8")], .42, .36, .75)
    + lg("scarf", [(0, "#ffb3a0"), (.5, "#ff8fa3"), (1, "#e85d7d")], 0, 0, 1, .6)
    + rg("gem", [(0, "#d8fff2"), (.45, "#5fe8cd"), (1, "#149e8c")], .35, .3, .8)
    + rg("pglow", [(0, "#ffe9b0", .55), (.6, "#ffd98a", .18), (1, "#ffd98a", 0)])
    + lg("foot", [(0, "#ffd9a0"), (1, "#e09a5c")])
)

def spirit(pose):
    """One 64x64 frame, character centred on (32,32), facing right."""
    p = dict(squash=1.0, stretch=1.0, lean=0, bob=0, eyes="open", mouth="smile",
             armL=(-15, 12), armR=(15, 12), footL=(-7, 24), footR=(8, 24),
             scarf=0, shadow=True, extra="", brow=0, cheek=.55)
    p.update(pose)
    sx, sy = p["stretch"], p["squash"]
    # scarf tails streaming behind (left), wave phase from pose
    w1, w2 = p["scarf"], p["scarf"] + 2.2
    scarf = (
        f'<path d="M-6 -7 Q{-21} {-15+math.sin(w1)*4:.1f} {-31} {-9+math.sin(w1+1)*5:.1f} '
        f'Q{-21} {-1+math.sin(w2)*3:.1f} {-8} 2 Q{-14} -2 -6 -7Z" fill="url(#scarf)"/>'
        f'<path d="M-7 0 Q{-19} {2+math.sin(w2)*4:.1f} {-26} {9+math.sin(w2+1)*4:.1f} '
        f'Q{-17} {11} -7 7Z" fill="{CORAL_D}" opacity=".85"/>')
    # eyes
    if p["eyes"] == "blink":
        eyes = (f'<path d="M-9.5 -3 Q-6 -1 -2.5 -3 M4.5 -3 Q8 -1 11.5 -3" fill="none" '
                f'stroke="{INK}" stroke-width="1.9" stroke-linecap="round"/>')
    elif p["eyes"] == "happy":
        eyes = (f'<path d="M-9.5 -1.5 Q-6 -5.5 -2.5 -1.5 M4.5 -1.5 Q8 -5.5 11.5 -1.5" fill="none" '
                f'stroke="{INK}" stroke-width="1.9" stroke-linecap="round"/>')
    else:
        look = 1.6 if p["eyes"] == "side" else .8
        eyes = "".join(
            f'<ellipse cx="{cx+look}" cy="-3" rx="2.7" ry="4.1" fill="{INK}"/>'
            f'<circle cx="{cx+look-1}" cy="-4.8" r="1.15" fill="#fff"/>'
            f'<circle cx="{cx+look+1.1}" cy="-1.2" r=".55" fill="#bff0dd"/>'
            for cx in (-6, 8))
    brow = (f'<path d="M-9.5 {-9.5+p["brow"]} L-3 {-10.5-p["brow"]} M5 {-10.5-p["brow"]} L11.5 {-9.5+p["brow"]}" '
            f'stroke="#7a5c3e" stroke-width="1.5" stroke-linecap="round" fill="none"/>' if p["brow"] else "")
    mouths = {
        "smile": f'<path d="M-1 3.4 Q1.6 5.6 4.2 3.2" fill="none" stroke="#a96a52" stroke-width="1.6" stroke-linecap="round"/>',
        "open": f'<ellipse cx="1.6" cy="4.2" rx="2.2" ry="2.8" fill="#8c4a3d"/><ellipse cx="1.6" cy="5.4" rx="1.3" ry="1.2" fill="#ff9d9d"/>',
        "o": f'<circle cx="1.6" cy="4" r="1.9" fill="#8c4a3d"/>',
        "grin": f'<path d="M-1.6 2.8 Q1.6 7 5 2.8 Q1.6 4.6 -1.6 2.8Z" fill="#8c4a3d"/>',
    }
    def arm(hand, front):
        hx, hy = hand
        shx = 12 if front else -12
        col = "#2a9d8f" if front else "#17707c"
        return (f'<path d="M{shx} 6 Q{(shx+hx)/2} {(6+hy)/2+3} {hx} {hy}" fill="none" stroke="{col}" '
                f'stroke-width="6" stroke-linecap="round"/>'
                f'<circle cx="{hx}" cy="{hy}" r="3.4" fill="#ffe9c4"/>')
    def foot(f):
        fx, fy = f
        return (f'<path d="M{fx-5} {fy} Q{fx} {fy-4.5} {fx+6} {fy-.5} Q{fx+6.5} {fy+3} {fx} {fy+3.2} '
                f'Q{fx-5.5} {fy+3} {fx-5} {fy}Z" fill="url(#foot)"/>')
    shadow = ('<ellipse cx="32" cy="58.5" rx="15" ry="3.4" fill="#06222b" opacity=".32"/>' if p["shadow"] else "")
    body = f'''<g transform="translate(32 {32+p["bob"]}) rotate({p["lean"]}) scale({sx} {sy})">
<circle cx="0" cy="0" r="29" fill="url(#pglow)"/>
{scarf}
{arm(p["armL"], False)}
{foot(p["footL"])}{foot(p["footR"])}
<path d="M0 -25 C13 -25 19 -13 18.5 1 C18 15 12 25 1 26 C-10 25 -17 15 -17.5 0 C-18 -14 -12 -25 0 -25Z"
 fill="url(#cloak)" stroke="{INK}" stroke-opacity=".25" stroke-width="1.2"/>
<path d="M-17.5 8 C-10 15 10 15 18.5 6 C18 18 11 25.5 1 26 C-9 25.5 -16.5 18 -17.5 8Z" fill="{TEAL_D}" opacity=".35"/>
<ellipse cx="1" cy="15" rx="8.5" ry="8" fill="{PEARL}" opacity=".92"/>
<path d="M0 -25 C13 -25 19 -13 18.5 -2 C13 -9 6 -11.5 0 -11.5 C-8 -11.5 -14 -8 -17.5 -1 C-18 -14 -12 -25 0 -25Z" fill="url(#hood)"/>
<path d="M-3 -24.5 Q-6 -31 1 -32.5 Q7 -31 5 -24 Q1 -27 -3 -24.5Z" fill="{AQUA}"/>
<circle cx="1" cy="-31.5" r="2.6" fill="{CORAL}"/><circle cx=".2" cy="-32.4" r=".9" fill="#fff" opacity=".9"/>
<ellipse cx="1" cy="-2" rx="13.5" ry="12" fill="url(#face)"/>
<path d="M-12.5 -8 Q-6 -15.5 3 -15 Q12 -14.5 14.5 -7 Q8 -11 1 -11 Q-7 -11 -12.5 -8Z" fill="{TEAL}"/>
{eyes}{brow}
<ellipse cx="-10" cy="2.5" rx="3.4" ry="2.1" fill="{CORAL}" opacity="{p["cheek"]}"/><ellipse cx="12.5" cy="2.5" rx="3.2" ry="2" fill="{CORAL}" opacity="{p["cheek"]}"/>
{mouths[p["mouth"]]}
<path d="M-13.5 3.5 Q0 10 14.5 3.5 L13.5 9 Q0 14.5 -12.5 9Z" fill="url(#scarf)"/>
<circle cx="1" cy="9.2" r="4.6" fill="{BRASS}"/><circle cx="1" cy="9.2" r="3.3" fill="url(#gem)"/>
<path d="M14.5 -16 Q19.5 -6 18 6" fill="none" stroke="#eafff6" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>
{arm(p["armR"], True)}
{p["extra"]}
</g>'''
    return shadow + body

POSES = [
    dict(),                                                                                     # 0 idle
    dict(eyes="blink", bob=.6, cheek=.65),                                                      # 1 blink
    dict(lean=7, bob=-1.5, scarf=1, armL=(-16, 4), armR=(17, 16), footL=(-11, 21), footR=(12, 25), eyes="side"),   # 2 run
    dict(lean=6, bob=-3, scarf=2.4, armL=(-13, 14), armR=(15, 8), footL=(2, 26), footR=(-4, 22), eyes="side"),     # 3 run
    dict(lean=7, bob=-1.5, scarf=3.8, armL=(-15, 16), armR=(18, 3), footL=(12, 24), footR=(-12, 20), eyes="side"),  # 4 run
    dict(lean=6, bob=-3, scarf=5.2, armL=(-14, 7), armR=(14, 14), footL=(-3, 22), footR=(3, 26), eyes="side"),      # 5 run
    dict(squash=1.07, stretch=.94, lean=-4, scarf=2, armL=(-18, -12), armR=(19, -14),
         footL=(-6, 27), footR=(7, 25), mouth="open", shadow=False,
         extra=sparkle(-20, 14, 4) + sparkle(21, 18, 3.2)),                                     # 6 rise
    dict(lean=10, scarf=-2.5, armL=(-20, -6), armR=(20, -8), footL=(-9, 23), footR=(10, 21),
         mouth="o", shadow=False, brow=1.2),                                                    # 7 fall / wall
    dict(lean=24, squash=.9, stretch=1.12, scarf=4, armL=(-19, 10), armR=(20, 6),
         footL=(-13, 19), footR=(-6, 24), eyes="side", mouth="grin", brow=1.6, shadow=False,
         extra="".join(f'<path d="M{-24-i*3} {-14+i*8} h{-9-i*2}" stroke="#d8fff2" stroke-width="2.2" '
                       f'stroke-linecap="round" opacity="{.85-i*.16}"/>' for i in range(4))),  # 8 dash
    dict(squash=.82, stretch=1.16, bob=4.5, scarf=1.2, armL=(-19, 15), armR=(20, 15),
         footL=(-11, 22), footR=(12, 22), eyes="happy", mouth="open",
         extra="".join(f'<ellipse cx="{x}" cy="24" rx="5" ry="2.6" fill="#f6dca6" opacity=".65"/>'
                       for x in (-19, 20))),                                                    # 9 land
    dict(bob=-2, eyes="happy", mouth="grin", armL=(-18, -14), armR=(19, -15),
         footL=(-8, 24), footR=(9, 24), shadow=False,
         extra=sparkle(-21, -18, 4.5, "#ffe9a8") + sparkle(22, -12, 3.6) + sparkle(17, 16, 3, "#ffc7d4")),  # 10 apex/celebrate
    dict(lean=38, scarf=3, armL=(-17, -4), armR=(18, 14), footL=(-10, 24), footR=(4, 27),
         mouth="smile", shadow=False,
         extra=bubble(24, -20, 3.4) + bubble(18, -27, 2.4) + bubble(-22, -14, 2.8)),           # 11 swim
]

def player_sheet(n):
    frames = "".join(f'<g transform="translate({i*64} 0)">{spirit(POSES[i])}</g>' for i in range(n))
    return svg(n * 64, 64, PLAYER_DEFS, frames,
               f"tide-spirit sheet: {n} frames of 64x64; 0 idle 1 blink 2-5 run 6 rise "
               "7 fall/wall 8 dash 9 land 10 apex/celebrate" + (" 11 swim" if n > 11 else ""))

# ============================ REEF TILES ============================
# 4 variants x 128 wide. The game samples only the top 128x32 and stretches it
# over each platform, so the top band carries the readable surface; the lower
# half continues the rock for completeness.
TILE_DEFS = (
    lg("tReef", [(0, "#7fc98f"), (.14, "#3f8f74"), (.5, "#1d5f5e"), (1, "#0e3a44")])
    + lg("tFloat", [(0, "#f6dca6"), (.16, "#dfae6d"), (.55, "#a9762f"), (1, "#6e4a26")])
    + lg("tGlass", [(0, "#c9f5e3"), (.2, "#6fe0cb"), (.6, "#2a9db0"), (1, "#14606e")])
    + lg("tSeal", [(0, "#8a7a5c"), (.16, "#5c5040"), (.55, "#33302c"), (1, "#17181c")])
    + lg("tTop", [(0, "#fff3cf"), (1, "#f6dca6")])
)

def tile(variant):
    grad = ["tReef", "tFloat", "tGlass", "tSeal"][variant]
    body = [f'<path d="M0 4 Q32 0 64 3 Q96 0 128 4 L128 40 Q110 58 88 52 Q64 64 40 53 Q14 60 0 42Z" fill="url(#{grad})"/>']
    # strata lines
    for i, y in enumerate((16, 27, 39)):
        body.append(f'<path d="M2 {y} Q34 {y-4} 64 {y+1} Q96 {y+5} 126 {y-2}" fill="none" '
                    f'stroke="#06222b" stroke-opacity="{.28-i*.05}" stroke-width="2.4"/>')
    # cracks
    for x in (22, 58, 96):
        body.append(f'<path d="M{x} 8 l4 9 l-3 8 l5 7" fill="none" stroke="#06222b" stroke-opacity=".3" stroke-width="1.6"/>')
    body.append(speckles(4, 8, 120, 40, 46, ["#ffffff", FOAM, SAND], 1.6, .35))
    if variant == 0:  # living reef stone: moss cap, coral sprigs, shells
        body.append(f'<path d="M0 5 Q20 -1 42 3 Q64 -2 88 3 Q110 -1 128 5 L128 11 Q96 7 64 10 Q30 7 0 11Z" fill="{KELP_L}"/>')
        body.append(f'<path d="M0 5 Q20 -1 42 3 Q64 -2 88 3 Q110 -1 128 5" fill="none" stroke="{FOAM}" stroke-width="2.6"/>')
        body.append(coral_branch(18, 34, 20, CORAL, "#ffd9e2", 1, 3.4))
        body.append(coral_branch(112, 36, 17, ORANGE, "#ffe3c2", 1, 3))
        for x in (44, 76):
            body.append(f'<path d="M{x} 30 q6 -7 12 0 q-6 4 -12 0Z" fill="{PEARL}" opacity=".9"/>')
        body.append(kelp_strand(64, 52, 22, 6, 3, KELP, KELP_L))
    elif variant == 1:  # floating sandstone raft: planks, brass bands, rope
        for x in (0, 32, 64, 96):
            body.append(f'<rect x="{x+1}" y="6" width="30" height="26" rx="4" fill="#ffffff" opacity=".07"/>')
        for x in (30, 62, 94):
            body.append(f'<rect x="{x}" y="2" width="5" height="34" rx="2" fill="{BRASS_D}"/>'
                        f'<circle cx="{x+2.5}" cy="10" r="1.8" fill="{BRASS}"/><circle cx="{x+2.5}" cy="26" r="1.8" fill="{BRASS}"/>')
        body.append(f'<path d="M0 5 Q64 -2 128 5" fill="none" stroke="#fff3cf" stroke-width="3.4"/>')
        body.append(f'<path d="M14 44 q8 10 2 18 M114 44 q-8 10 -2 18" fill="none" stroke="#c9a15e" stroke-width="3" stroke-linecap="round"/>')
        body.append(sparkle(48, 18, 4, "#fff3cf", .8))
    elif variant == 2:  # tideglass: translucent facets and glow
        for pts, op in [("8,6 40,4 30,30 6,28", .22), ("44,4 78,6 70,32 36,30", .13),
                        ("82,5 120,7 116,30 76,32", .2), ("20,32 58,34 48,54 24,50", .12)]:
            body.append(f'<polygon points="{pts}" fill="#eafff6" opacity="{op}"/>')
        body.append(f'<path d="M0 5 Q64 -2 128 5" fill="none" stroke="#ffffff" stroke-width="3.2"/>')
        body.append(sparkle(30, 16, 5) + sparkle(92, 22, 4) + sparkle(64, 40, 3.4))
        body.append(bubble(52, 24, 3) + bubble(104, 14, 2.4))
    else:  # ancient seal: dark basalt, brass trim, carved tide-rune
        body.append(f'<rect x="0" y="3" width="128" height="5" fill="{BRASS}"/>')
        body.append(f'<rect x="0" y="29" width="128" height="3.4" fill="{BRASS}" opacity=".75"/>')
        body.append(f'<circle cx="64" cy="19" r="9" fill="none" stroke="{BRASS}" stroke-width="2.4"/>'
                    f'<path d="M57 19 q3.5 -4.5 7 0 q3.5 4.5 7 0" fill="none" stroke="{SAND}" stroke-width="2.2" stroke-linecap="round"/>')
        for x in (16, 112):
            body.append(f'<circle cx="{x}" cy="19" r="3.4" fill="{BRASS}"/><circle cx="{x}" cy="19" r="1.5" fill="#5c5040"/>')
        body.append(sparkle(38, 14, 3.2, "#ffe9a8", .8))
    return "".join(body)

def reef_tiles():
    return svg(512, 64, TILE_DEFS,
               "".join(f'<g transform="translate({i*128} 0)">{tile(i)}</g>' for i in range(4)),
               "reef tiles: 4 variants x 128x64 (game samples top 128x32): "
               "0 living reef 1 floating sandstone 2 tideglass 3 ancient seal")

# ===================== PROPS + ENVIRONMENT RUINS =====================
# Sandstone-and-teal storybook ruins, warm lit windows, coral/kelp dressing.
RUIN_DEFS = (
    lg("stone", [(0, "#f2e0b2"), (.3, "#c9b98a"), (.68, "#72917a"), (1, "#2c554a")], 0, 0, .55, 1)
    + lg("stoneD", [(0, "#b3c49c"), (.5, "#5d8270"), (1, "#1f443b")], 0, 0, .6, 1)
    + rg("winGlow", [(0, "#fff3cf"), (.55, "#f6c97a"), (1, "#e09a4e")], .5, .4, .7)
    + rg("lampGlow", [(0, "#ffe9b0", .8), (1, "#ffe9b0", 0)])
    + lg("roof", [(0, "#ffab8a"), (.55, "#e87a5d"), (1, "#b04a44")], 0, 0, .4, 1)
)

def window_(x, y, w=9, h=15, lit=True):
    fill = "url(#winGlow)" if lit else "#17352f"
    return (f'<path d="M{x} {y+h} L{x} {y+w/2} Q{x+w/2} {y-2} {x+w} {y+w/2} L{x+w} {y+h}Z" fill="{fill}" '
            f'stroke="{INK}" stroke-opacity=".35" stroke-width="1.2"/>'
            + (f'<circle cx="{x+w/2}" cy="{y+h/2}" r="{w*1.15}" fill="url(#lampGlow)"/>' if lit else ""))

def ruin_dressing(w, h, seed_kelp=True):
    """Coral, kelp, shells and sparkle at a ruin's base (cell w x h)."""
    out = [f'<ellipse cx="{w/2}" cy="{h-3}" rx="{w*.44}" ry="6" fill="#06222b" opacity=".3"/>']
    out.append(coral_branch(14, h - 4, 30, CORAL, "#ffd9e2", 1, 4))
    out.append(coral_branch(w - 16, h - 4, 24, ORANGE, "#ffe3c2", 1, 3.6))
    if seed_kelp:
        out.append(kelp_strand(26, h - 2, 46, 9, 4.5, KELP, KELP_L))
        out.append(kelp_strand(w - 28, h - 2, 38, -8, 4, "#256e52", KELP))
    for x in (w * .32, w * .62):
        out.append(f'<path d="M{x} {h-6} q7 -8 14 0 q-7 5 -14 0Z" fill="{PEARL}" opacity=".9"/>')
    out.append(sparkle(w * .78, h * .3, 3.6, "#fff3cf", .7))
    return "".join(out)

def prop(i):
    """128x160 foreground prop; base anchored at bottom of cell."""
    w, h = 128, 160
    if i == 0:  # broken arch
        body = (f'<path d="M14 {h} L20 52 Q22 22 52 14 L62 30 Q40 38 38 62 L40 {h}Z" fill="url(#stone)"/>'
                f'<path d="M114 {h} L108 66 Q104 40 84 30 L76 46 Q92 54 92 76 L90 {h}Z" fill="url(#stoneD)"/>'
                f'<path d="M52 14 Q68 8 84 16 L80 34 Q66 26 56 32Z" fill="url(#stone)"/>'
                + window_(24, 84) + window_(96, 96, lit=False))
    elif i == 1:  # lantern tower with coral roof
        body = (f'<path d="M38 {h} L44 58 L84 58 L90 {h}Z" fill="url(#stone)"/>'
                f'<path d="M30 60 Q64 22 98 60 Q64 48 30 60Z" fill="url(#roof)"/>'
                f'<circle cx="64" cy="30" r="6" fill="{BRASS}"/><path d="M64 24 v-9" stroke="{BRASS_D}" stroke-width="3" stroke-linecap="round"/>'
                + window_(59, 74, 11, 19) + window_(52, 112, 9, 14, lit=False) + window_(70, 122, 9, 14))
    elif i == 2:  # tide shrine: pearl on a carved plinth under a small arch
        body = (f'<path d="M22 {h} L28 70 Q30 34 64 28 Q98 34 100 70 L106 {h} L88 {h} L86 78 Q84 52 64 50 Q44 52 42 78 L40 {h}Z" fill="url(#stone)"/>'
                f'<rect x="46" y="{h-34}" width="36" height="34" rx="4" fill="url(#stoneD)"/>'
                f'<circle cx="64" cy="{h-52}" r="24" fill="url(#lampGlow)"/>'
                f'<circle cx="64" cy="{h-54}" r="11" fill="{PEARL}"/><circle cx="60" cy="{h-58}" r="3.4" fill="#fff"/>'
                f'<path d="M50 {h-46} q14 9 28 0 q-14 4 -28 0Z" fill="{BRASS}"/>')
    else:  # coral-crowned pillar pair with hanging lantern
        body = (f'<rect x="26" y="52" width="17" height="{h-52}" rx="5" fill="url(#stone)"/>'
                f'<rect x="85" y="40" width="17" height="{h-40}" rx="5" fill="url(#stoneD)"/>'
                f'<rect x="20" y="42" width="29" height="12" rx="4" fill="url(#stoneD)"/>'
                f'<rect x="79" y="30" width="29" height="12" rx="4" fill="url(#stone)"/>'
                f'<path d="M64 44 v22" stroke="{BRASS_D}" stroke-width="2.6"/>'
                f'<circle cx="64" cy="78" r="17" fill="url(#lampGlow)"/>'
                f'<path d="M55 66 h18 l-3 20 h-12Z" fill="{BRASS}"/><circle cx="64" cy="76" r="5.4" fill="url(#winGlow)"/>'
                + coral_branch(34, 44, 26, CORAL, "#ffd9e2", 1, 3.6)
                + coral_branch(94, 32, 22, ORANGE, "#ffe3c2", 1, 3.4))
    return body + ruin_dressing(w, h)

def reef_props():
    return svg(512, 160, RUIN_DEFS,
               "".join(f'<g transform="translate({i*128} 0)">{prop(i)}</g>' for i in range(4)),
               "reef props: 4 cells x 128x160, base at cell bottom: "
               "0 broken arch 1 lantern tower 2 pearl shrine 3 lantern pillars")

def env(i):
    """128x192 background ruin; base anchored at bottom of cell."""
    w, h = 128, 192
    if i == 0:      # grand arch
        body = (f'<path d="M10 {h} L16 74 Q20 26 64 18 Q108 26 112 74 L118 {h} L92 {h} L88 86 '
                f'Q84 50 64 46 Q44 50 40 86 L36 {h}Z" fill="url(#stone)"/>'
                + window_(20, 108) + window_(99, 108) + window_(59, 24, 10, 16))
    elif i == 1:    # twin pillars + carved lintel
        body = (f'<rect x="16" y="58" width="24" height="{h-58}" rx="6" fill="url(#stone)"/>'
                f'<rect x="88" y="58" width="24" height="{h-58}" rx="6" fill="url(#stoneD)"/>'
                f'<rect x="8" y="34" width="112" height="26" rx="7" fill="url(#stone)"/>'
                f'<path d="M52 47 q6 -7 12 0 q6 7 12 0" fill="none" stroke="{BRASS}" stroke-width="3" stroke-linecap="round"/>'
                + window_(23, 92) + window_(95, 118, lit=False))
    elif i == 2:    # broken tower, tilted cap
        body = (f'<path d="M36 {h} L42 62 L58 44 L74 58 L88 48 L92 {h}Z" fill="url(#stone)"/>'
                f'<path d="M40 64 L90 50 L94 68 L44 80Z" fill="url(#roof)"/>'
                + window_(58, 92, 11, 18) + window_(50, 132, lit=False) + window_(70, 146))
    elif i == 3:    # domed shrine
        body = (f'<path d="M24 {h} L28 104 L100 104 L104 {h}Z" fill="url(#stone)"/>'
                f'<path d="M22 106 Q26 52 64 44 Q102 52 106 106Z" fill="url(#roof)"/>'
                f'<circle cx="64" cy="38" r="7" fill="{BRASS}"/><circle cx="64" cy="38" r="15" fill="url(#lampGlow)"/>'
                f'<path d="M50 {h} L52 132 Q54 116 64 114 Q74 116 76 132 L78 {h}Z" fill="#17352f"/>'
                + window_(34, 122) + window_(85, 122))
    elif i == 4:    # stair ruins climbing right
        body = "".join(
            f'<rect x="{12+k*24}" y="{h-34-k*30}" width="27" height="{34+k*30}" rx="5" '
            f'fill="url(#{"stone" if k%2==0 else "stoneD"})"/>' for k in range(4))
        body += window_(88, 52) + window_(40, 128, lit=False) + window_(64, 98) \
            + coral_branch(104, 66, 26, CORAL, "#ffd9e2", 1, 3.6) \
            + kelp_strand(20, h - 36, 34, 7, 3.6, KELP, KELP_L)
    elif i == 5:    # giant shell gate
        body = (f'<path d="M64 26 Q112 40 114 {h} L88 {h} Q86 92 64 84 Q42 92 40 {h} L14 {h} Q16 40 64 26Z" fill="url(#stone)"/>'
                + "".join(f'<path d="M64 34 Q{64+dx} 90 {64+dx*1.5} {h-6}" fill="none" stroke="{INK}" '
                          f'stroke-opacity=".18" stroke-width="3"/>' for dx in (-34, -17, 17, 34))
                + f'<circle cx="64" cy="52" r="9" fill="{PEARL}"/><circle cx="64" cy="52" r="17" fill="url(#lampGlow)"/>'
                + coral_branch(30, 62, 24, CORAL, "#ffd9e2", 1, 3.4)
                + coral_branch(98, 62, 20, ORANGE, "#ffe3c2", 1, 3.2))
    elif i == 6:    # obelisk with tide ring
        body = (f'<path d="M50 {h} L56 66 L64 40 L72 66 L78 {h}Z" fill="url(#stone)"/>'
                f'<circle cx="64" cy="52" r="27" fill="none" stroke="{BRASS}" stroke-width="5"/>'
                f'<circle cx="64" cy="52" r="27" fill="none" stroke="#ffe9a8" stroke-width="1.8"/>'
                f'<path d="M56 118 q4 -5 8 0 q4 5 8 0 M56 138 q4 -5 8 0 q4 5 8 0" fill="none" '
                f'stroke="{SAND}" stroke-width="2.6" stroke-linecap="round"/>'
                + window_(59, 156, 10, 16))
    else:           # kelp-wrapped gatehouse
        body = (f'<rect x="20" y="78" width="88" height="{h-78}" rx="8" fill="url(#stoneD)"/>'
                f'<path d="M12 82 Q64 34 116 82 Q64 66 12 82Z" fill="url(#roof)"/>'
                f'<path d="M48 {h} L50 128 Q52 110 64 108 Q76 110 78 128 L80 {h}Z" fill="#17352f"/>'
                + window_(30, 104) + window_(89, 104)
                + kelp_strand(28, h - 4, 92, 12, 5, KELP, KELP_L)
                + kelp_strand(102, h - 4, 76, -10, 4.5, "#256e52", KELP))
    return body + ruin_dressing(w, h)

def environment():
    return svg(1024, 192, RUIN_DEFS,
               "".join(f'<g transform="translate({i*128} 0)">{env(i)}</g>' for i in range(8)),
               "drift environment: 8 cells x 128x192, base at cell bottom: 0 grand arch "
               "1 lintel pillars 2 broken tower 3 domed shrine 4 stair ruins 5 shell gate "
               "6 ring obelisk 7 kelp gatehouse")

# ============================ HAZARDS ============================
# 4 cells x 64x96. Spikes are stretched over their platform span; drones are
# squashed to ~64x56 in game, so silhouettes are bold and centred.
HAZARD_DEFS = (
    lg("spike", [(0, "#ffd9e2"), (.35, "#ff8fa3"), (.75, "#e85d7d"), (1, "#8c2f4d")], 0, 0, .6, 1)
    + lg("spikeO", [(0, "#ffe3c2"), (.4, "#ff9e5e"), (1, "#b04a2e")], 0, 0, .6, 1)
    + rg("jelly", [(0, "#ffd9e2"), (.55, "#ff8fa3"), (1, "#d14d72")], .42, .3, .8)
    + lg("crab", [(0, "#ffb37a"), (.55, "#f27d4d"), (1, "#b04a2e")], 0, 0, .5, 1)
    + rg("urchin", [(0, "#c9b8f0"), (.55, "#8a6fd6"), (1, "#4a3577")], .42, .32, .8)
    + rg("hglow", [(0, "#ff9d9d", .5), (1, "#ff9d9d", 0)])
)

def angry_eyes(cx, cy, gap=11, r=3.4):
    out = []
    for s in (-1, 1):
        ex = cx + s * gap
        out.append(f'<circle cx="{ex}" cy="{cy}" r="{r+1.6}" fill="#fff6e0"/>'
                   f'<circle cx="{ex}" cy="{cy+.6}" r="{r}" fill="{INK}"/>'
                   f'<circle cx="{ex-1}" cy="{cy-1}" r="1.1" fill="#fff"/>'
                   f'<path d="M{ex-s*(r+3)} {cy-r-4.5} L{ex+s*(r+2)} {cy-r-1}" stroke="{INK}" '
                   f'stroke-width="2.4" stroke-linecap="round"/>')
    return "".join(out)

def hazard(i):
    if i == 0:  # coral crystal spikes on dark rock
        out = [f'<ellipse cx="32" cy="90" rx="30" ry="7" fill="#06222b" opacity=".35"/>',
               f'<path d="M2 96 Q6 76 22 80 Q32 72 44 79 Q58 76 62 96Z" fill="#23483f"/>']
        spikes = [(8, 34, 13), (20, 12, 15), (33, 26, 14), (45, 6, 15), (55, 36, 11)]
        for n, (x, top, wdt) in enumerate(spikes):
            grad = "spikeO" if n % 2 else "spike"
            out.append(f'<path d="M{x-wdt/2} 92 Q{x-wdt*.28} {(top+92)/2} {x} {top} '
                       f'Q{x+wdt*.3} {(top+92)/2} {x+wdt/2} 92Z" fill="url(#{grad})" '
                       f'stroke="#7a2440" stroke-opacity=".4" stroke-width="1.2"/>'
                       f'<path d="M{x} {top+4} Q{x-2} {(top+92)/2} {x-3} 88" fill="none" '
                       f'stroke="#ffffff" stroke-opacity=".65" stroke-width="2"/>')
        out.append(sparkle(45, 4, 3.6, "#ffd9e2") + sparkle(20, 10, 3, "#ffe3c2"))
        return "".join(out)
    if i == 1:  # jellyfish drone
        tent = "".join(
            f'<path d="M{x} 58 Q{x-6} 72 {x+2} 84 Q{x+7} 92 {x} 96" fill="none" stroke="{CORAL_D}" '
            f'stroke-width="4.4" stroke-linecap="round" opacity=".9"/>' for x in (16, 26, 38, 48))
        return (f'<circle cx="32" cy="44" r="30" fill="url(#hglow)"/>' + tent
                + f'<path d="M6 56 Q4 22 32 16 Q60 22 58 56 Q50 48 42 56 Q32 47 22 56 Q14 48 6 56Z" fill="url(#jelly)" '
                  f'stroke="#8c2f4d" stroke-opacity=".35" stroke-width="1.4"/>'
                + speckles(14, 22, 36, 22, 12, ["#ffffff", "#ffd9e2"], 2, .6)
                + angry_eyes(32, 40)
                + f'<path d="M27 50 q5 -3.4 10 0" fill="none" stroke="{INK}" stroke-width="2.2" stroke-linecap="round"/>'
                + sparkle(50, 24, 3.4, "#ffd9e2"))
    if i == 2:  # crab-shell drone
        legs = "".join(
            f'<path d="M{32+s*20} {62+k*7} q{s*13} {2} {s*15} {12}" fill="none" stroke="#b04a2e" '
            f'stroke-width="4.6" stroke-linecap="round"/>' for s in (-1, 1) for k in range(2))
        claws = "".join(
            f'<path d="M{32+s*24} 52 q{s*12} -14 {s*6} -26 q{s*-9} 4 {s*-4} 13 q{s*-8} -2 {s*-6} 7 '
            f'q{s*2} 8 {s*4} 6Z" fill="url(#crab)" stroke="#7a2e1c" stroke-opacity=".4" stroke-width="1.3"/>'
            for s in (-1, 1))
        return (f'<circle cx="32" cy="50" r="30" fill="url(#hglow)"/>' + legs + claws
                + f'<ellipse cx="32" cy="54" rx="25" ry="19" fill="url(#crab)" stroke="#7a2e1c" stroke-opacity=".4" stroke-width="1.4"/>'
                + f'<path d="M12 48 Q32 36 52 48 M16 62 Q32 52 48 62" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2.4"/>'
                + f'<path d="M24 38 v-9 M40 38 v-9" stroke="#b04a2e" stroke-width="3.4" stroke-linecap="round"/>'
                + angry_eyes(32, 26, gap=8, r=3.2)
                + f'<path d="M26 60 q6 -4 12 0" fill="none" stroke="{INK}" stroke-width="2.4" stroke-linecap="round"/>')
    # 3: spiky urchin-fish drone
    spikes = "".join(
        f'<path d="M{32+math.cos(a)*17:.1f} {48+math.sin(a)*15:.1f} L{32+math.cos(a)*29:.1f} {48+math.sin(a)*27:.1f} '
        f'L{32+math.cos(a+.32)*17:.1f} {48+math.sin(a+.32)*15:.1f}Z" fill="#6a4fb0"/>'
        for a in [k * math.pi / 6 + .2 for k in range(12)])
    return (f'<circle cx="32" cy="48" r="31" fill="url(#hglow)"/>' + spikes
            + f'<circle cx="32" cy="48" r="20" fill="url(#urchin)" stroke="#35245c" stroke-opacity=".45" stroke-width="1.4"/>'
            + speckles(18, 34, 28, 26, 14, ["#e6dcff", "#ffffff"], 1.8, .7)
            + angry_eyes(32, 44, gap=8.5)
            + f'<path d="M26 56 l3 -3.4 l3 3.4 l3 -3.4 l3 3.4" fill="none" stroke="#fff6e0" '
              f'stroke-width="2.2" stroke-linejoin="round"/>'
            + sparkle(52, 26, 3.2, "#e6dcff"))

def hazards():
    return svg(256, 96, HAZARD_DEFS,
               "".join(f'<g transform="translate({i*64} 0)">{hazard(i)}</g>' for i in range(4)),
               "hazards: 4 cells x 64x96: 0 coral spikes 1 jellyfish drone "
               "2 crab drone 3 urchin drone")

# ======================= NEW: AMBIENT CREATURES =======================
# 4 cols x 2 rows of 96x96 cells, creatures centred, facing right.
CREATURE_DEFS = (
    lg("fishA", [(0, "#ffb3a0"), (.55, "#ff8fa3"), (1, "#e85d7d")], 0, 0, .8, 1)
    + lg("fishB", [(0, "#a8f0dd"), (.55, "#2fb3a6"), (1, "#14606e")], 0, 0, .8, 1)
    + lg("fishC", [(0, "#ffe9a8"), (.55, "#f2b95c"), (1, "#d97f36")], 0, 0, .8, 1)
    + rg("jellyB", [(0, "#d8fff2"), (.55, "#6fe0cb"), (1, "#1d8a8c")], .42, .3, .8)
    + lg("turtle", [(0, "#8fd694"), (.6, "#3e9b6e"), (1, "#1d5f4a")], 0, 0, .6, 1)
    + lg("horse", [(0, "#ffd9a0"), (.55, "#f29e5c"), (1, "#c96a3d")], 0, 0, .7, 1)
    + rg("cglow", [(0, "#ffe9b0", .45), (1, "#ffe9b0", 0)])
)

def cute_eye(x, y, r=3):
    return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="{INK}"/>'
            f'<circle cx="{x-r*.35}" cy="{y-r*.4}" r="{r*.38}" fill="#fff"/>')

def fish(grad, stripe, fin):
    return (f'<circle cx="48" cy="48" r="34" fill="url(#cglow)"/>'
            f'<path d="M26 48 Q8 30 6 24 Q20 26 27 38 Q18 48 27 58 Q20 70 6 72 Q8 66 26 48Z" fill="{fin}"/>'
            f'<path d="M22 48 Q40 24 66 30 Q86 36 88 48 Q86 60 66 66 Q40 72 22 48Z" fill="url(#{grad})"/>'
            f'<path d="M44 31 Q38 48 44 65 M58 30 Q52 48 58 66" fill="none" stroke="{stripe}" stroke-width="5" opacity=".55"/>'
            f'<path d="M48 30 Q56 16 68 20 Q60 30 52 33Z" fill="{fin}"/>'
            f'<path d="M52 56 Q62 66 56 74 Q46 66 48 57Z" fill="{fin}" opacity=".9"/>'
            f'<ellipse cx="70" cy="56" rx="9" ry="6.4" fill="{PEARL}" opacity=".55"/>'
            + cute_eye(74, 43, 3.6)
            + f'<path d="M84 51 q3 2 0 4.4" fill="none" stroke="{INK}" stroke-width="1.8" stroke-linecap="round"/>'
            f'<ellipse cx="76" cy="51" rx="4" ry="2.4" fill="{CORAL}" opacity=".5"/>'
            + bubble(90, 32, 2.6) + sparkle(34, 30, 3.2))

def jelly(grad, tent_colour, spots):
    tent = "".join(
        f'<path d="M{x} 52 Q{x-7} 66 {x+1} 78 Q{x+6} 86 {x-1} 92" fill="none" stroke="{tent_colour}" '
        f'stroke-width="4.6" stroke-linecap="round" opacity=".88"/>' for x in (30, 42, 54, 66))
    return (f'<circle cx="48" cy="46" r="35" fill="url(#cglow)"/>' + tent
            + f'<path d="M20 54 Q16 20 48 15 Q80 20 76 54 Q68 45 59 54 Q48 44 37 54 Q28 45 20 54Z" fill="url(#{grad})"/>'
            + speckles(28, 20, 40, 24, 12, spots, 2.4, .65)
            + cute_eye(40, 38, 3.2) + cute_eye(57, 38, 3.2)
            + f'<path d="M44 45 q4.5 3.6 9 0" fill="none" stroke="{INK}" stroke-width="2" stroke-linecap="round"/>'
            f'<ellipse cx="33" cy="45" rx="4.4" ry="2.6" fill="{CORAL}" opacity=".55"/>'
            f'<ellipse cx="64" cy="45" rx="4.4" ry="2.6" fill="{CORAL}" opacity=".55"/>'
            + sparkle(72, 22, 3.4))

def creature(i):
    if i == 0: return fish("fishA", "#fff0f3", CORAL_D)
    if i == 1: return fish("fishB", "#eafff6", TEAL)
    if i == 2: return fish("fishC", "#fff6e0", "#d97f36")
    if i == 3: return jelly("jelly", CORAL_D, ["#ffffff", "#ffd9e2"])
    if i == 4: return jelly("jellyB", "#1d8a8c", ["#ffffff", "#c9f5e3"])
    if i == 5:  # turtle
        return (f'<circle cx="48" cy="50" r="35" fill="url(#cglow)"/>'
                f'<path d="M30 66 q-14 4 -16 14 q12 4 20 -4Z M62 68 q12 8 20 4 q-2 -12 -16 -12Z" fill="{KELP}"/>'
                f'<ellipse cx="46" cy="54" rx="30" ry="21" fill="url(#turtle)"/>'
                f'<ellipse cx="46" cy="50" rx="21" ry="14.5" fill="#2e7d5b"/>'
                + "".join(f'<circle cx="{x}" cy="{y}" r="5.4" fill="none" stroke="{SAND}" stroke-width="2.2" opacity=".85"/>'
                          for x, y in [(34, 46), (48, 42), (58, 52), (42, 58)])
                + f'<circle cx="82" cy="44" r="10.5" fill="#7cc98f"/>' + cute_eye(85, 42, 3)
                + f'<path d="M87 48 q3 2.4 5.6 .6" fill="none" stroke="{INK}" stroke-width="1.8" stroke-linecap="round"/>'
                f'<ellipse cx="80" cy="49" rx="3.6" ry="2.2" fill="{CORAL}" opacity=".55"/>'
                + bubble(90, 26, 2.6) + sparkle(26, 30, 3.2))
    if i == 6:  # seahorse
        return (f'<circle cx="48" cy="48" r="35" fill="url(#cglow)"/>'
                f'<path d="M38 44 Q26 34 20 40 Q26 52 38 54Z" fill="{CORAL}" opacity=".9"/>'
                f'<path d="M52 14 Q66 12 70 24 L84 30 Q86 36 78 37 L66 36 Q62 46 64 56 '
                f'Q66 70 56 78 Q44 86 36 76 Q30 67 40 62 Q48 58 50 66" fill="none" stroke="url(#horse)" '
                f'stroke-width="13" stroke-linecap="round"/>'
                f'<path d="M50 12 l-3 -7 M58 12 l1 -8 M66 15 l6 -6" stroke="{BRASS}" stroke-width="3.4" stroke-linecap="round"/>'
                + "".join(f'<path d="M{x} {y} q7 3 13 1" fill="none" stroke="#fff6e0" stroke-opacity=".6" stroke-width="2.6"/>'
                          for x, y in [(52, 44), (54, 56), (50, 68)])
                + cute_eye(63, 26, 3.4)
                + f'<ellipse cx="58" cy="33" rx="4" ry="2.4" fill="{CORAL}" opacity=".6"/>'
                + bubble(88, 20, 2.6) + sparkle(30, 24, 3.2))
    # 7: friendly crab
    legs = "".join(
        f'<path d="M{48+s*22} {60+k*8} q{s*15} 0 {s*18} 13" fill="none" stroke="#c96a3d" '
        f'stroke-width="5" stroke-linecap="round"/>' for s in (-1, 1) for k in range(2))
    claws = "".join(
        f'<path d="M{48+s*26} 50 q{s*15} -18 {s*7} -32 q{s*-11} 5 {s*-5} 16 q{s*-10} -3 {s*-7} 8 '
        f'q{s*3} 10 {s*5} 8Z" fill="url(#horse)" stroke="#9c4f28" stroke-opacity=".4" stroke-width="1.4"/>'
        for s in (-1, 1))
    return (f'<circle cx="48" cy="52" r="36" fill="url(#cglow)"/>' + legs + claws
            + f'<ellipse cx="48" cy="56" rx="27" ry="19" fill="url(#horse)"/>'
            f'<path d="M26 50 Q48 38 70 50" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="2.6"/>'
            f'<path d="M40 40 v-11 M56 40 v-11" stroke="#c96a3d" stroke-width="3.6" stroke-linecap="round"/>'
            + cute_eye(40, 26, 3.6) + cute_eye(56, 26, 3.6)
            + f'<path d="M42 60 q6 5 12 0" fill="none" stroke="{INK}" stroke-width="2.2" stroke-linecap="round"/>'
            f'<ellipse cx="34" cy="58" rx="4.6" ry="2.8" fill="{CORAL}" opacity=".6"/>'
            f'<ellipse cx="62" cy="58" rx="4.6" ry="2.8" fill="{CORAL}" opacity=".6"/>'
            + sparkle(80, 24, 3.2))

def ambient_creatures():
    cells = "".join(f'<g transform="translate({(i%4)*96} {(i//4)*96})">{creature(i)}</g>' for i in range(8))
    return svg(384, 192, CREATURE_DEFS + HAZARD_DEFS, cells,
               "ambient creatures: 4x2 grid of 96x96 cells, centred, facing right: "
               "row0: 0 coral fish 1 aqua fish 2 gold fish 3 pink jellyfish; "
               "row1: 4 aqua jellyfish 5 turtle 6 seahorse 7 crab. "
               "Cell (col,row) source rect: x=col*96 y=row*96 w=96 h=96")

# ======================= NEW: COLLECTIBLES =======================
# 3x3 grid of 96x96 cells.
COLL_DEFS = (
    rg("shardG", [(0, "#eafff6"), (.45, "#6fe0cb"), (1, "#149e8c")], .38, .3, .85)
    + rg("seedG", [(0, "#fff6e0"), (.5, "#f6c97a"), (1, "#d97f36")], .4, .32, .85)
    + rg("relicG", [(0, "#fffdf4"), (.5, "#f6dc8a"), (1, "#c9862e")], .4, .32, .85)
    + rg("lampLit", [(0, "#fffdf4"), (.45, "#ffe9a8"), (1, "#f2a95c")], .5, .42, .7)
    + rg("halo", [(0, "#ffe9b0", .75), (.6, "#ffd98a", .25), (1, "#ffd98a", 0)])
    + lg("brassG", [(0, "#f6dc8a"), (.55, "#d9a94f"), (1, "#a9762f")], 0, 0, .6, 1)
    + lg("shellG", [(0, "#ffd9e2"), (.55, "#ff8fa3"), (1, "#d14d72")], 0, 0, .6, 1)
)

def lantern(lit):
    flame = (f'<circle cx="48" cy="42" r="30" fill="url(#halo)"/>'
             f'<ellipse cx="48" cy="42" rx="10" ry="14" fill="url(#lampLit)"/>'
             f'<path d="M48 32 q6 8 0 16 q-6 -8 0 -16Z" fill="#fffdf4"/>'
             + sparkle(70, 24, 3.6, "#ffe9a8") + sparkle(26, 30, 3)) if lit else \
            f'<ellipse cx="48" cy="42" rx="9" ry="13" fill="#33565e"/>'
    cap = BRASS if lit else "#5c7a72"
    return (flame
            + f'<path d="M48 88 v-24" stroke="#3d5a4d" stroke-width="6" stroke-linecap="round"/>'
            f'<path d="M30 90 q18 -8 36 0 l-3 5 h-30Z" fill="#23483f"/>'
            f'<path d="M34 28 Q48 12 62 28 L58 33 H38Z" fill="{cap}"/>'
            f'<circle cx="48" cy="13" r="4.4" fill="{cap}"/>'
            f'<path d="M36 33 h24 l-2.4 24 h-19.2Z" fill="none" stroke="{cap}" stroke-width="3.4"/>'
            f'<rect x="34" y="57" width="28" height="6" rx="3" fill="{cap}"/>'
            + (f'<circle cx="48" cy="42" r="3.2" fill="{PEARL}"/>' if lit else ""))

def flow_gate(charged):
    ring = BRASS if charged else "#5c7a72"
    inner = (f'<circle cx="48" cy="48" r="27" fill="url(#halo)"/>'
             f'<path d="M30 48 q6 -8 12 0 q6 8 12 0 q6 -8 12 0" fill="none" stroke="{AQUA_L}" '
             f'stroke-width="3.4" stroke-linecap="round"/>'
             + sparkle(48, 14, 4.4, "#ffe9a8") + sparkle(78, 62, 3.4)) if charged else \
            f'<path d="M48 21 a27 27 0 0 1 23 14" fill="none" stroke="{AQUA}" stroke-width="4" stroke-linecap="round"/>'
    gems = "".join(
        f'<circle cx="{48+math.cos(a)*34:.1f}" cy="{48+math.sin(a)*34:.1f}" r="4.6" '
        f'fill="{"url(#shardG)" if charged else "#33565e"}" stroke="{ring}" stroke-width="1.6"/>'
        for a in [k * math.pi / 2 + .4 for k in range(4)])
    return (inner
            + f'<circle cx="48" cy="48" r="34" fill="none" stroke="{ring}" stroke-width="7"/>'
            f'<circle cx="48" cy="48" r="34" fill="none" stroke="#fff6e0" stroke-opacity="{.65 if charged else .15}" '
            f'stroke-width="2" stroke-dasharray="4 9"/>'
            + gems
            + f'<circle cx="48" cy="48" r="5" fill="{PEARL if charged else "#5c7a72"}"/>')

def spring(compressed):
    top_y = 62 if compressed else 40
    coil = "".join(
        f'<path d="M34 {top_y+10+k*((80-top_y-10)/3):.0f} q14 {-7 if compressed else -11} 28 0" fill="none" '
        f'stroke="{BRASS_D}" stroke-width="4.4" stroke-linecap="round"/>' for k in range(3))
    return (f'<ellipse cx="48" cy="90" rx="30" ry="5.4" fill="#06222b" opacity=".3"/>'
            + coil
            + f'<path d="M22 {top_y+8} Q48 {top_y-14} 74 {top_y+8} Q48 {top_y+15} 22 {top_y+8}Z" fill="url(#shellG)"/>'
            f'<path d="M26 {top_y+4} Q48 {top_y-7} 70 {top_y+4}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2.6"/>'
            f'<rect x="24" y="80" width="48" height="10" rx="5" fill="url(#brassG)"/>'
            + (sparkle(76, 26, 3.6, "#ffd9e2") if not compressed else ""))

def collectible(i):
    if i == 0:  # tide shard
        return (f'<circle cx="48" cy="48" r="32" fill="url(#halo)"/>'
                f'<path d="M48 12 L66 44 L48 84 L30 44Z" fill="url(#shardG)"/>'
                f'<path d="M48 12 L57 44 L48 84 L39 44Z" fill="#eafff6" opacity=".55"/>'
                f'<path d="M30 44 H66" stroke="#0e6e62" stroke-opacity=".5" stroke-width="2"/>'
                + sparkle(66, 26, 4) + sparkle(30, 62, 3))
    if i == 1:  # tideglass seed
        return (f'<circle cx="48" cy="50" r="33" fill="url(#halo)"/>'
                f'<path d="M48 14 Q70 36 66 58 Q62 80 48 84 Q34 80 30 58 Q26 36 48 14Z" fill="url(#seedG)"/>'
                f'<path d="M48 24 Q58 42 54 62 Q51 74 48 76 Q45 74 42 62 Q38 42 48 24Z" fill="#fff6e0" opacity=".6"/>'
                f'<path d="M48 14 q-2 -8 6 -11 q1 8 -6 11Z" fill="{KELP_L}"/>'
                + sparkle(68, 34, 3.8, "#ffe9a8"))
    if i == 2:  # ancient relic: eight-point tide star
        pts = []
        for k in range(16):
            a = k * math.pi / 8 - math.pi / 2
            r = 34 if k % 2 == 0 else 15
            pts.append(f"{48+math.cos(a)*r:.1f},{48+math.sin(a)*r:.1f}")
        return (f'<circle cx="48" cy="48" r="38" fill="url(#halo)"/>'
                f'<polygon points="{" ".join(pts)}" fill="url(#relicG)" stroke="{BRASS_D}" stroke-width="1.6"/>'
                f'<circle cx="48" cy="48" r="10.5" fill="url(#shardG)" stroke="{BRASS}" stroke-width="2.4"/>'
                f'<circle cx="44.5" cy="44.5" r="3" fill="#fff"/>'
                + sparkle(76, 22, 4, "#ffe9a8") + sparkle(20, 70, 3.2))
    if i == 3: return lantern(True)
    if i == 4: return lantern(False)
    if i == 5: return flow_gate(True)
    if i == 6: return flow_gate(False)
    if i == 7: return spring(False)
    return spring(True)

def collectibles():
    cells = "".join(f'<g transform="translate({(i%3)*96} {(i//3)*96})">{collectible(i)}</g>' for i in range(9))
    return svg(288, 288, COLL_DEFS, cells,
               "collectibles: 3x3 grid of 96x96 cells, centred: row0: 0 tide shard "
               "1 tideglass seed 2 ancient relic; row1: 3 checkpoint lantern lit "
               "4 lantern unlit 5 flow gate charged; row2: 6 flow gate recharging "
               "7 spring ready 8 spring compressed. Source rect: x=col*96 y=row*96 w=96 h=96")

# ======================= NEW: FLORA & CORAL =======================
FLORA_DEFS = (
    lg("fanG", [(0, "#ffc7a3"), (.55, "#ff9e5e"), (1, "#d95f43")], 0, 0, .7, 1)
    + rg("brainG", [(0, "#ffc7d4"), (.6, "#f28ba8"), (1, "#c9507a")], .42, .34, .8)
    + lg("anemG", [(0, "#d8c8ff"), (.55, "#a887e8"), (1, "#6a4fb0")], 0, 0, .5, 1)
    + rg("starG", [(0, "#ffe3a3"), (.6, "#f2a95c"), (1, "#d97f36")], .45, .38, .8)
)

def flora(i):
    base = f'<ellipse cx="48" cy="90" rx="30" ry="5.4" fill="#06222b" opacity=".28"/>'
    if i == 0:
        return base + coral_branch(40, 90, 58, CORAL, "#ffd9e2", 1.1, 7.5) \
            + coral_branch(62, 90, 40, ORANGE, "#ffe3c2", 1, 4.6)
    if i == 1:  # sea fan
        ribs = "".join(f'<path d="M48 88 Q{48+dx*.5} 56 {48+dx} {30+abs(dx)*.55:.0f}" fill="none" '
                       f'stroke="#b04a2e" stroke-opacity=".45" stroke-width="1.8"/>'
                       for dx in (-30, -20, -10, 0, 10, 20, 30))
        return (base + f'<path d="M48 88 Q14 74 16 40 Q30 16 48 20 Q66 16 80 40 Q82 74 48 88Z" fill="url(#fanG)" opacity=".94"/>'
                + ribs + f'<path d="M48 88 v-14" stroke="#8c4a2e" stroke-width="5" stroke-linecap="round"/>'
                + speckles(24, 30, 48, 44, 20, ["#fff6e0"], 1.5, .5))
    if i == 2:  # brain coral
        squig = "".join(f'<path d="M{x} {y} q7 -6 14 0 q7 6 14 0" fill="none" stroke="#a83a63" '
                        f'stroke-opacity=".55" stroke-width="2.6" stroke-linecap="round"/>'
                        for x, y in [(24, 58), (30, 70), (48, 48), (52, 64), (36, 80)])
        return (base + f'<path d="M14 90 Q10 52 38 40 Q48 30 60 40 Q86 50 82 90Z" fill="url(#brainG)"/>'
                + squig + sparkle(70, 40, 3.2, "#ffd9e2"))
    if i == 3:  # anemone
        tent = "".join(
            f'<path d="M48 74 Q{48+math.cos(a)*24:.0f} {74+math.sin(a)*16-14:.0f} '
            f'{48+math.cos(a)*33:.0f} {62+math.sin(a)*20-16:.0f}" fill="none" stroke="url(#anemG)" '
            f'stroke-width="5.4" stroke-linecap="round"/>'
            f'<circle cx="{48+math.cos(a)*33:.0f}" cy="{62+math.sin(a)*20-16:.0f}" r="3.6" fill="#ffd9f2"/>'
            for a in [math.pi + k * math.pi / 9 for k in range(10)])
        return (base + f'<path d="M32 90 Q34 70 48 68 Q62 70 64 90Z" fill="#6a4fb0"/>' + tent
                + f'<ellipse cx="48" cy="68" rx="13" ry="6" fill="#d8c8ff"/>')
    if i == 4:  # kelp cluster
        return (base + kelp_strand(34, 90, 72, 12, 6, KELP, KELP_L)
                + kelp_strand(52, 90, 84, -6, 6.6, "#256e52", KELP)
                + kelp_strand(68, 90, 60, 10, 5.4, KELP_L, "#8fd694")
                + bubble(78, 24, 2.8))
    if i == 5:  # sea grass
        blades = "".join(
            f'<path d="M{x} 90 Q{x+lean*.4} {90-h*.6} {x+lean} {90-h}" fill="none" '
            f'stroke="{c}" stroke-width="4.6" stroke-linecap="round"/>'
            for x, h, lean, c in [(26, 44, -10, KELP), (36, 58, -4, KELP_L), (47, 66, 5, KELP),
                                  (58, 54, 11, "#5cb87f"), (69, 42, 14, "#256e52")])
        return base + blades + sparkle(74, 34, 3)
    if i == 6:  # shells
        return (base
                + f'<path d="M20 84 Q14 56 40 50 Q64 56 58 84 Q39 74 20 84Z" fill="url(#shellG)"/>'
                + "".join(f'<path d="M39 76 Q{39+dx} 62 {39+dx*1.25} 54" fill="none" stroke="#a83a63" '
                          f'stroke-opacity=".45" stroke-width="2"/>' for dx in (-14, -7, 0, 7, 14))
                + f'<path d="M58 88 Q56 68 74 66 Q90 70 86 88 Q72 80 58 88Z" fill="{PEARL}"/>'
                f'<circle cx="39" cy="80" r="5" fill="#fff6e0"/><circle cx="37.4" cy="78.4" r="1.7" fill="#fff"/>'
                + sparkle(78, 52, 3.2))
    # 7: starfish
    pts = []
    for k in range(10):
        a = k * math.pi / 5 - math.pi / 2
        r = 34 if k % 2 == 0 else 16
        pts.append((48 + math.cos(a) * r, 56 + math.sin(a) * r * .92))
    path = "M" + " L".join(f"{x:.0f} {y:.0f}" for x, y in pts) + "Z"
    dots = "".join(f'<circle cx="{48+math.cos(a)*d:.0f}" cy="{56+math.sin(a)*d*.92:.0f}" r="2.6" fill="#fff6e0" opacity=".85"/>'
                   for a in [k * 2 * math.pi / 5 - math.pi / 2 for k in range(5)] for d in (12, 22))
    return (base + f'<path d="{path}" fill="url(#starG)" stroke="#b06a2e" stroke-opacity=".4" stroke-width="1.6"/>'
            + dots + cute_eye(43, 52, 2.6) + cute_eye(53, 52, 2.6)
            + f'<path d="M44 58 q4 3.4 8 0" fill="none" stroke="{INK}" stroke-width="1.8" stroke-linecap="round"/>')

def flora_coral():
    cells = "".join(f'<g transform="translate({(i%4)*96} {(i//4)*96})">{flora(i)}</g>' for i in range(8))
    return svg(384, 192, FLORA_DEFS + COLL_DEFS, cells,
               "flora & coral: 4x2 grid of 96x96 cells, base near cell bottom (y~90): "
               "row0: 0 branching coral 1 sea fan 2 brain coral 3 anemone; "
               "row1: 4 kelp cluster 5 sea grass 6 shells+pearl 7 starfish. "
               "Source rect: x=col*96 y=row*96 w=96 h=96")

# ================= NEW: BACKGROUND SILHOUETTES =================
def silhouettes():
    far, near = "#1d5f6e", "#0e3d4a"
    # far layer: arches + towers (edges match: same arch profile at x=0 and 1024)
    far_shapes = (
        f'<path d="M0 256 L0 120 Q60 70 130 118 L138 256 L96 256 L90 168 Q62 138 34 166 L28 256Z" fill="{far}" opacity=".55"/>'
        f'<path d="M1024 256 L1024 120 Q964 70 894 118 L886 256 L928 256 L934 168 Q962 138 990 166 L996 256Z" fill="{far}" opacity=".55"/>'
        f'<path d="M250 256 L258 96 L292 74 L326 96 L334 256Z" fill="{far}" opacity=".5"/>'
        f'<path d="M470 256 L478 140 Q512 92 556 138 L564 256 L528 256 L524 182 Q512 164 500 182 L496 256Z" fill="{far}" opacity=".55"/>'
        f'<path d="M700 256 L708 110 L742 88 L776 110 L784 256Z" fill="{far}" opacity=".5"/>')
    windows = "".join(f'<rect x="{x}" y="{y}" width="5" height="9" rx="2.4" fill="#f6dc8a" opacity=".75"/>'
                      for x, y in [(284, 130), (300, 168), (734, 146), (752, 186), (512, 120), (60, 96), (956, 96)])
    # whale silhouette swimming across the upper middle
    whale = (f'<g fill="{near}" opacity=".72"><path d="M330 84 Q400 46 500 58 Q580 66 624 44 '
             f'Q612 74 636 88 Q596 92 566 104 Q470 128 384 112 Q340 104 330 84Z"/>'
             f'<path d="M448 108 q-6 26 -26 34 q26 6 40 -16Z"/></g>'
             f'<circle cx="596" cy="76" r="3" fill="{FOAM}" opacity=".8"/>')
    fish_sil = "".join(
        f'<path d="M{x} {y} q14 -8 28 0 q-14 8 -28 0Z M{x} {y} l-9 -7 v14Z" fill="{near}" opacity=".6"/>'
        for x, y in [(150, 70), (196, 92), (660, 66), (712, 88), (850, 60)])
    kelp_far = "".join(kelp_strand(x, 256, h, lean, 9, far, far)
                       for x, h, lean in [(180, 150, 22), (400, 128, -18), (640, 158, 20), (830, 122, -16)])
    kelp_near = "".join(kelp_strand(x, 256, h, lean, 13, near, near)
                        for x, h, lean in [(0, 170, 26), (1024, 170, -26), (356, 140, 20), (600, 150, -22)])
    # note: kelp at x=0 leans right, x=1024 leans left by same amount -> tiles seamlessly
    rocks = (f'<path d="M0 256 Q120 224 260 244 Q420 222 560 242 Q720 224 860 244 Q960 230 1024 244 '
             f'L1024 256Z" fill="{near}" opacity=".85"/>')
    return svg(1024, 256, "", far_shapes + windows + whale + fish_sil + kelp_far + kelp_near + rocks,
               "background silhouettes: 1024x256 transparent strip, tileable horizontally "
               "(left/right edges match). Draw behind world, parallax ~0.3, anchored to view bottom. "
               "Contains distant arches/towers, lit windows, whale, fish and kelp silhouettes.")

# ======================= NEW: UI ORNAMENTS =======================
UI_DEFS = (
    lg("uiBrass", [(0, "#f6dc8a"), (.55, "#d9a94f"), (1, "#a9762f")], 0, 0, .6, 1)
    + lg("uiPanel", [(0, "#17707c"), (.6, "#0e4a56"), (1, "#0b2e3a")], 0, 0, .5, 1)
    + rg("uiGem", [(0, "#d8fff2"), (.5, "#5fe8cd"), (1, "#149e8c")], .38, .3, .85)
)

def corner():
    """128x128 corner flourish for the top-left; flip for other corners."""
    return (f'<path d="M6 122 V34 Q6 6 34 6 H122" fill="none" stroke="url(#uiBrass)" stroke-width="5" stroke-linecap="round"/>'
            f'<path d="M18 122 V42 Q18 18 42 18 H122" fill="none" stroke="{AQUA_L}" stroke-opacity=".65" stroke-width="2.4"/>'
            f'<path d="M6 66 Q26 60 30 40 Q14 44 10 58Z" fill="{KELP_L}"/>'
            f'<path d="M66 6 Q60 26 40 30 Q44 14 58 10Z" fill="{KELP_L}"/>'
            + coral_branch(26, 34, 24, CORAL, "#ffd9e2", 1, 3.4)
            + f'<circle cx="34" cy="34" r="11" fill="url(#uiBrass)"/><circle cx="34" cy="34" r="7.4" fill="url(#uiGem)"/>'
            f'<circle cx="31.6" cy="31.6" r="2.2" fill="#fff"/>'
            + sparkle(58, 16, 3.6, "#ffe9a8") + sparkle(16, 58, 3.6, "#ffe9a8"))

def divider():
    wave = f'<path d="M14 0 q12 -11 24 0 q12 11 24 0 q12 -11 24 0 q12 11 24 0 q12 -11 24 0 q12 11 24 0 q12 -11 24 0 q12 11 24 0 q12 -11 24 0" fill="none" stroke="{AQUA_L}" stroke-width="3.4" stroke-linecap="round"/>'
    return (wave
            + f'<circle cx="128" cy="0" r="13" fill="url(#uiBrass)"/><circle cx="128" cy="0" r="8.6" fill="url(#uiGem)"/>'
            f'<circle cx="125.4" cy="-2.6" r="2.4" fill="#fff"/>'
            f'<circle cx="8" cy="0" r="4.6" fill="{CORAL}"/><circle cx="248" cy="0" r="4.6" fill="{CORAL}"/>'
            + sparkle(64, -12, 3.4, "#ffe9a8") + sparkle(192, -12, 3.4, "#ffe9a8"))

def badge():
    pts = []
    for k in range(16):
        a = k * math.pi / 8 - math.pi / 2
        r = 44 if k % 2 == 0 else 36
        pts.append(f"{48+math.cos(a)*r:.1f},{48+math.sin(a)*r:.1f}")
    return (f'<polygon points="{" ".join(pts)}" fill="url(#uiPanel)" stroke="url(#uiBrass)" stroke-width="3.4"/>'
            f'<circle cx="48" cy="48" r="29" fill="none" stroke="{AQUA_L}" stroke-opacity=".7" stroke-width="2" stroke-dasharray="3 6"/>'
            f'<path d="M30 52 q6 -8 12 0 q6 8 12 0 q6 -8 12 0" fill="none" stroke="{FOAM}" stroke-width="3.6" stroke-linecap="round"/>'
            f'<circle cx="48" cy="36" r="7" fill="url(#uiGem)"/><circle cx="45.8" cy="33.8" r="2" fill="#fff"/>'
            + sparkle(70, 28, 3.4, "#ffe9a8"))

def button(pressed):
    y = 6 if pressed else 0
    fill = "#0e4a56" if pressed else "url(#uiPanel)"
    return (f'<rect x="4" y="{10+y}" width="152" height="44" rx="22" fill="#06222b" opacity=".45"/>'
            f'<rect x="4" y="{4+y}" width="152" height="44" rx="22" fill="{fill}" stroke="url(#uiBrass)" stroke-width="3"/>'
            f'<rect x="11" y="{10+y}" width="138" height="16" rx="8" fill="#ffffff" opacity="{.08 if pressed else .16}"/>'
            f'<circle cx="28" cy="{26+y}" r="7" fill="url(#uiGem)"/>'
            f'<path d="M48 {26+y} q6 -7 12 0 q6 7 12 0 q6 -7 12 0 q6 7 12 0" fill="none" '
            f'stroke="{FOAM}" stroke-opacity=".8" stroke-width="3" stroke-linecap="round"/>'
            + ("" if pressed else sparkle(140, 14, 3.6, "#ffe9a8")))

def ui_ornaments():
    body = (f'<g>{corner()}</g>'
            f'<g transform="translate(128 0) scale(-1 1) translate(-128 0)">{corner()}</g>'
            f'<g transform="translate(256 64)">{divider()}</g>'
            f'<g transform="translate(0 128)">{badge()}</g>'
            f'<g transform="translate(112 152)">{button(False)}</g>'
            f'<g transform="translate(112 212)">{button(True)}</g>'
            f'<g transform="translate(288 128)">{badge()}</g>'
            f'<g transform="translate(400 152) scale(.62)">{corner()}</g>')
    return svg(512, 288, UI_DEFS, body,
               "UI ornaments 512x288. Layout (x,y,w,h): corner flourish TL (0,0,128,128); "
               "corner TR pre-flipped (128,0,128,128) [flip either for bottom corners]; "
               "divider (256,40,256,48) wave centred y=64; badge/medallion (0,128,96,96) "
               "and copy (288,128,96,96); button normal (112,152,160,60); button pressed "
               "(112,212,160,60); small corner (400,152,80,80). Buttons are blank plates: "
               "draw label text over the right two-thirds.")

# ======================= NEW: PARTICLES =======================
PART_DEFS = (
    rg("pBubble", [(0, "#ffffff", .1), (.75, "#dffcf2", .16), (1, "#eafff6", .5)], .5, .5, .5)
    + rg("pGlow", [(0, "#fffdf4"), (.35, "#ffe9a8", .85), (1, "#ffd98a", 0)], .5, .5, .5)
    + rg("pDrop", [(0, "#eafff6"), (.55, "#6fe0cb"), (1, "#1d8a8c")], .38, .3, .85)
    + rg("pMote", [(0, "#fff6e0"), (1, "#f6dc8a", 0)], .5, .5, .5)
)

def particle(i):
    if i == 0:
        return (f'<circle cx="32" cy="32" r="24" fill="url(#pBubble)" stroke="#eafff6" stroke-opacity=".8" stroke-width="2.4"/>'
                f'<ellipse cx="23" cy="21" rx="7" ry="4.4" fill="#fff" opacity=".85" transform="rotate(-32 23 21)"/>'
                f'<circle cx="42" cy="43" r="2.6" fill="#fff" opacity=".6"/>')
    if i == 1:
        return sparkle(32, 32, 26, "#fff3cf") + sparkle(32, 32, 13, "#ffffff")
    if i == 2:
        return (f'<circle cx="32" cy="32" r="17" fill="url(#pMote)"/>'
                f'<circle cx="32" cy="32" r="5" fill="#fffdf4"/>')
    if i == 3:  # splash droplet
        return (f'<path d="M32 6 Q50 32 50 44 Q50 58 32 58 Q14 58 14 44 Q14 32 32 6Z" fill="url(#pDrop)"/>'
                f'<ellipse cx="25" cy="40" rx="4.6" ry="8" fill="#fff" opacity=".75" transform="rotate(-14 25 40)"/>'
                + sparkle(48, 16, 3.4))
    if i == 4:
        return (f'<circle cx="32" cy="32" r="29" fill="url(#pGlow)"/>'
                f'<circle cx="32" cy="32" r="10" fill="#fffdf4"/>')
    # 5: foam puff / ripple ring
    return (f'<circle cx="32" cy="36" r="21" fill="none" stroke="{FOAM}" stroke-width="4" opacity=".85"/>'
            f'<circle cx="32" cy="36" r="12" fill="none" stroke="#ffffff" stroke-width="3" opacity=".7"/>'
            + bubble(18, 18, 5) + bubble(46, 14, 4) + bubble(52, 30, 3))

def particles():
    cells = "".join(f'<g transform="translate({i*64} 0)">{particle(i)}</g>' for i in range(6))
    return svg(384, 64, PART_DEFS, cells,
               "particles: 6 cells x 64x64, centred: 0 bubble 1 sparkle 2 mote "
               "3 splash droplet 4 glow orb 5 foam ripple. Source rect: x=i*64 y=0 w=64 h=64")

if __name__ == "__main__":
    write("tide-spirit-sheet-v2.svg", player_sheet(12))
    write("tide-spirit-sheet.svg", player_sheet(11))
    write("reef-tiles.svg", reef_tiles())
    write("reef-props.svg", reef_props())
    write("hazard-atlas.svg", hazards())
    write("drift-environment-atlas.svg", environment())
    write("ambient-creatures.svg", ambient_creatures())
    write("collectibles.svg", collectibles())
    write("flora-coral.svg", flora_coral())
    write("background-silhouettes.svg", silhouettes())
    write("ui-ornaments.svg", ui_ornaments())
    write("particles.svg", particles())
