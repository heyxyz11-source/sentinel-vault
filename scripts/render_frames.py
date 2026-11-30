"""Render 1080p demo frames for Sentinel Vault (all data from verified on-chain output)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path("/root/security/out/reactive/sentinel-vault/video-frames")
OUT.mkdir(parents=True, exist_ok=True)
W, H = 1920, 1080
BG = (11, 16, 32)
CARD = (20, 26, 48)
LINE = (40, 50, 84)
TEXT = (230, 236, 255)
MUTED = (139, 153, 196)
GREEN = (74, 222, 128)
AMBER = (251, 191, 36)
ACCENT = (129, 140, 248)

FONTS = "/usr/share/fonts/truetype/dejavu/"
def font(size, bold=False):
    name = "DejaVuSansMono-Bold.ttf" if bold else "DejaVuSansMono.ttf"
    return ImageFont.truetype(FONTS + name, size)

def frame(title, subtitle=None):
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, 8], fill=ACCENT)
    d.text((80, 55), title, font=font(52, True), fill=TEXT)
    if subtitle:
        d.text((82, 128), subtitle, font=font(24), fill=MUTED)
    return im, d

def card(d, x, y, w, h, label, value, color=TEXT):
    d.rounded_rectangle([x, y, x + w, y + h], radius=16, fill=CARD, outline=LINE, width=2)
    d.text((x + 24, y + 18), label, font=font(21), fill=MUTED)
    d.text((x + 24, y + 58), value, font=font(30, True), fill=color)

# 1 — title
im, d = frame("SENTINEL VAULT", "Autonomous Event-Driven Stop-Loss & Treasury Guard")
d.text((80, 260), "Reactive Omni Buildathon 2026", font=font(38, True), fill=ACCENT)
d.text((80, 330), "Track: Set It and Forget It  |  Prize: $2,000 1st + $250 runner-up", font=font(26), fill=TEXT)
d.text((80, 430), "Ethereum Sepolia  ->  Reactive Lasna  ->  Ethereum Sepolia", font=font(28), fill=MUTED)
d.rounded_rectangle([80, 540, 1840, 800], radius=20, fill=CARD, outline=LINE, width=2)
d.text((110, 575), "VERIFIED FULL LOOP", font=font(26, True), fill=GREEN)
for i, line in enumerate([
    "Origin event (Sepolia) -> react() (Lasna) -> Callback Proxy -> applyProtection() (Sepolia)",
    "Vault mode: ACTIVE -> PROTECTED   |   ProtectionReceipt emitted on-chain",
    "6/6 local Foundry invariant tests passed  |  All live TX status = 1",
]):
    d.text((110, 630 + i * 50), line, font=font(24), fill=TEXT)
d.text((80, 980), "heyxyz11-source/sentinel-vault", font=font(26), fill=ACCENT)
im.save(OUT / "01-title.png")

# 2 — architecture
im, d = frame("ARCHITECTURE", "One origin chain, one reactive chain, authenticated callback")
boxes = [
    (80, "1  ORIGIN", "SentinelVault.sol", "Ethereum Sepolia (11155111)", "publishMockEvent(price)", "emits MockPriceEvent"),
    (700, "2  REACTIVE", "SentinelReactive.sol", "Reactive Lasna (5318007)", "react(LogRecord) onlySystem", "price < 1000 -> callback"),
    (1320, "3  CALLBACK", "Callback Proxy", "Sepolia 0xAa14...D23b4", "applyProtection(...)", "PROTECTED + receipt"),
]
for x, num, a, b, c1, c2 in boxes:
    d.rounded_rectangle([x, 290, x + 520, 700], radius=18, fill=CARD, outline=ACCENT, width=3)
    d.text((x + 26, 320), num, font=font(26, True), fill=ACCENT)
    d.text((x + 26, 380), a, font=font(27, True), fill=TEXT)
    d.text((x + 26, 435), b, font=font(21), fill=MUTED)
    d.text((x + 26, 520), c1, font=font(22), fill=TEXT)
    d.text((x + 26, 570), c2, font=font(22), fill=GREEN)
for x in (610, 1230):
    d.text((x, 470), "->", font=font(52, True), fill=GREEN)
d.text((80, 820), "Security: onlySystem + onlyServiceProvider + onlyCallbackSender; chain/contract/topic validated in react()", font=font(23), fill=MUTED)
im.save(OUT / "02-architecture.png")

# 3 — negative path
im, d = frame("NEGATIVE PATH  -  NO CALLBACK", "Normal price 1200 (threshold 1000) must be ignored")
card(d, 80, 250, 840, 150, "ORIGIN TX (Sepolia)", "0xf74f2ae8...e57918b0")
card(d, 80, 430, 840, 150, "REACTIVE STATE (Lasna)", "eventsSeen = 1   callbacksRequested = 0", GREEN)
card(d, 80, 610, 840, 150, "VAULT STATE (Sepolia)", "mode = ACTIVE   receipts = 0", GREEN)
d.rounded_rectangle([980, 250, 1840, 760], radius=18, fill=CARD, outline=LINE, width=2)
d.text((1010, 285), "ASSERTIONS (all passed)", font=font(26, True), fill=GREEN)
for i, t in enumerate([
    "Subscription matched the Sepolia origin event",
    "react() executed on Lasna without requesting callback",
    "No ProtectionReceipt emitted",
    "Spoofed chain/topic rejected in local tests",
]):
    d.text((1010, 350 + i * 70), ("[OK] " + t), font=font(22), fill=TEXT)
im.save(OUT / "03-negative.png")

# 4 — happy path
im, d = frame("HAPPY PATH  -  FULL CROSS-CHAIN LOOP", "Breach price 900 -> stop-loss -> on-chain protection")
rows = [
    ("ORIGIN TX  (Sepolia)", "0xd3791e9d...cd7322bb0", "status 1"),
    ("REACTIVE TX  (Lasna)", "0xc21b28f9...a75d1490", "status 1"),
    ("CALLBACK TX  (Sepolia)", "0x1151cbdb...776d5b970b2", "status 1"),
]
for i, (label, val, st) in enumerate(rows):
    y = 240 + i * 170
    d.rounded_rectangle([80, y, 1840, y + 140], radius=16, fill=CARD, outline=LINE, width=2)
    d.text((110, y + 20), label, font=font(22), fill=MUTED)
    d.text((110, y + 62), val, font=font(30, True), fill=TEXT)
    d.text((1500, y + 55), st, font=font(28, True), fill=GREEN)
d.text((80, 780), "FINAL: mode = PROTECTED  |  protectionCount = 1  |  protectedAmount = 0.015 ETH", font=font(28, True), fill=AMBER)
d.text((80, 850), "ProtectionReceipt: price=900, reason=1, reactive=0x6F92...593c", font=font(24), fill=MUTED)
im.save(OUT / "04-happy.png")

# 5 — live dashboard representation
im, d = frame("LIVE RPC DASHBOARD", "Single-file UI: Sepolia + Lasna public RPC, no wallet needed")
data = [
    ("Vault mode", "PROTECTED", AMBER),
    ("Treasury", "0.05 ETH", TEXT),
    ("Protected bucket", "0.015 ETH", TEXT),
    ("Protection receipts", "1", TEXT),
    ("Events seen", "2", TEXT),
    ("Callbacks requested", "1", TEXT),
    ("Stop-loss threshold", "1000", TEXT),
    ("Last price", "900", TEXT),
]
for i, (label, val, col) in enumerate(data):
    x = 80 + (i % 4) * 440
    y = 250 + (i // 4) * 230
    card(d, x, y, 410, 190, label, val, col)
d.rounded_rectangle([80, 760, 1840, 960], radius=16, fill=CARD, outline=LINE, width=2)
d.text((110, 790), "ON-CHAIN ProtectionReceipt LOG", font=font(24, True), fill=GREEN)
d.text((110, 850), "block 12243257   price 900   reason 1   amount 0.015 ETH   tx 0x1151cbdb7d...", font=font(22), fill=TEXT)
im.save(OUT / "05-dashboard.png")

# 6 — close
im, d = frame("READY TO SUBMIT", "Reactive Omni Buildathon - Set It and Forget It")
d.text((80, 280), "PUBLIC REPOSITORY", font=font(26, True), fill=ACCENT)
d.text((80, 330), "github.com/heyxyz11-source/sentinel-vault", font=font(34, True), fill=TEXT)
d.text((80, 430), "CONTRACTS", font=font(26, True), fill=ACCENT)
d.text((80, 480), "Vault  0x4d079F50f94413E16ac2AAEfe4D6e106Fd9964c7 (Sepolia)", font=font(23), fill=TEXT)
d.text((80, 530), "Reactive 0x6F92aa30124C8943FAF9096e9Cb93432f406593c (Lasna)", font=font(23), fill=TEXT)
d.text((80, 640), "Deliverables: public repo + deployed contracts + tx hashes + live UI + HD demo", font=font(24), fill=MUTED)
d.text((80, 700), "Local tests: 6/6 passed  |  Live loop: verified end-to-end", font=font(24, True), fill=GREEN)
im.save(OUT / "06-close.png")

# concat file
lines = []
for f in ["01-title.png", "02-architecture.png", "03-negative.png", "04-happy.png", "05-dashboard.png", "06-close.png"]:
    lines.append(f"file '{OUT / f}'")
    lines.append("duration 15")
lines.append(f"file '{OUT / '06-close.png'}'")
(OUT / "list.txt").write_text("\n".join(lines) + "\n")
print("frames rendered", len(list(OUT.glob('*.png'))))
