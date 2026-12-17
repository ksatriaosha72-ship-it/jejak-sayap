#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""Membuat presentasi PPTX penjelasan detail JSC-1 (Jejak Sayap Cipher)."""

from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt

OUT = Path(__file__).resolve().parent.parent / "JSC-1-Penjelasan.pptx"

BG = RGBColor(0xFA, 0xF8, 0xF5)
INK = RGBColor(0x18, 0x17, 0x15)
BLUE = RGBColor(0x2C, 0x52, 0x82)
NAVY = RGBColor(0x1E, 0x3A, 0x5F)
MUTED = RGBColor(0x5C, 0x56, 0x4E)
FAINT = RGBColor(0x8C, 0x85, 0x7B)
LINE = RGBColor(0xE3, 0xDD, 0xD2)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
RED = RGBColor(0x9B, 0x2C, 0x2C)
GREEN = RGBColor(0x2F, 0x6B, 0x4F)
LIGHTBLUE = RGBColor(0xE9, 0xF0, 0xF8)
LIGHTRED = RGBColor(0xF8, 0xEC, 0xEC)
LIGHTGREEN = RGBColor(0xEB, 0xF4, 0xEE)
FONT = "Segoe UI"
MONO = "Consolas"

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
BLANK = prs.slide_layouts[6]
COUNT = {"n": 0}


def new_slide(bg=BG):
    COUNT["n"] += 1
    slide = prs.slides.add_slide(BLANK)
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = bg
    return slide


def text(slide, x, y, w, h, value, size=16, bold=False, color=INK,
         font=FONT, align=PP_ALIGN.LEFT, valign=MSO_ANCHOR.TOP, spacing=1.12):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = Inches(0.03)
    tf.margin_top = tf.margin_bottom = Inches(0.01)
    tf.vertical_anchor = valign
    for idx, line in enumerate(value.split("\n")):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.text = line
        p.alignment = align
        p.line_spacing = spacing
        p.space_after = Pt(3)
        for run in p.runs:
            run.font.size = Pt(size)
            run.font.bold = bold
            run.font.name = font
            run.font.color.rgb = color
    return box


def rect(slide, x, y, w, h, fill=WHITE, line=LINE, rounded=False, radius=0.08):
    kind = MSO_SHAPE.ROUNDED_RECTANGLE if rounded else MSO_SHAPE.RECTANGLE
    shape = slide.shapes.add_shape(kind, Inches(x), Inches(y), Inches(w), Inches(h))
    if fill is None:
        shape.fill.background()
    else:
        shape.fill.solid()
        shape.fill.fore_color.rgb = fill
    if line is None:
        shape.line.fill.background()
    else:
        shape.line.color.rgb = line
        shape.line.width = Pt(1)
    if rounded:
        try:
            shape.adjustments[0] = radius
        except Exception:
            pass
    return shape


def card(slide, x, y, w, h, title, body, accent=BLUE, fill=WHITE, title_size=15, body_size=13):
    rect(slide, x, y, w, h, fill=fill, line=LINE, rounded=True)
    rect(slide, x, y, 0.06, h, fill=accent, line=None)
    text(slide, x + 0.22, y + 0.16, w - 0.4, 0.35, title, title_size, True, accent)
    text(slide, x + 0.22, y + 0.6, w - 0.4, h - 0.75, body, body_size, False, INK)


def code_box(slide, x, y, w, h, code, size=11.5):
    rect(slide, x, y, w, h, fill=INK, line=None, rounded=True)
    text(slide, x + 0.2, y + 0.16, w - 0.4, h - 0.25, code, size, False,
         RGBColor(0xE8, 0xF0, 0xFA), font=MONO, spacing=1.18)


def table(slide, x, y, w, h, data, widths=None, size=12, font=FONT):
    shape = slide.shapes.add_table(len(data), len(data[0]), Inches(x), Inches(y), Inches(w), Inches(h))
    tbl = shape.table
    if widths:
        for idx, width in enumerate(widths):
            tbl.columns[idx].width = Inches(width)
    for r, row in enumerate(data):
        for c, value in enumerate(row):
            cell = tbl.cell(r, c)
            cell.text = str(value)
            cell.fill.solid()
            cell.fill.fore_color.rgb = INK if r == 0 else (WHITE if r % 2 else BG)
            for p in cell.text_frame.paragraphs:
                p.alignment = PP_ALIGN.LEFT if c == 0 else PP_ALIGN.CENTER
                for run in p.runs:
                    run.font.size = Pt(size)
                    run.font.bold = r == 0
                    run.font.name = font
                    run.font.color.rgb = WHITE if r == 0 else INK
    return tbl


def arrow(slide, x, y, w=0.42, h=0.22):
    shape = slide.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, Inches(x), Inches(y), Inches(w), Inches(h))
    shape.fill.solid()
    shape.fill.fore_color.rgb = BLUE
    shape.line.fill.background()


def header(slide, kicker, title, page=None):
    page = COUNT["n"]
    text(slide, 0.55, 0.32, 11.5, 0.3, kicker, 10.5, True, BLUE)
    text(slide, 0.55, 0.62, 12.2, 0.6, title, 27, True, INK)
    rect(slide, 0.55, 1.38, 12.2, 0.022, fill=LINE, line=None)
    text(slide, 0.55, 7.06, 9.5, 0.25, "JSC-1 · Jejak Sayap · Kriptografi untuk localStorage", 9, False, FAINT)
    text(slide, 12.0, 7.06, 0.75, 0.25, str(page), 9, False, FAINT, align=PP_ALIGN.RIGHT)


# ---------------------------------------------------------------- 1. Cover
s = new_slide(INK)
rect(s, 0, 0, 0.16, 7.5, fill=BLUE, line=None)
text(s, 0.9, 1.0, 11.5, 0.35, "PRESENTASI KRIPTOGRAFI · 2026", 12, True, RGBColor(0xA9, 0xC2, 0xE0))
text(s, 0.9, 1.6, 11.6, 1.0, "Jejak Sayap Cipher", 42, True, WHITE)
text(s, 0.9, 2.65, 11.6, 0.8, "(JSC-1)", 34, True, RGBColor(0x7E, 0xA8, 0xE0))
text(s, 0.9, 3.75, 11.2, 0.9,
     "Enkripsi data localStorage — algoritma baru, reversibel,\ntanpa pola karakter berulang",
     17, False, RGBColor(0xE3, 0xDD, 0xD2))
for i, label in enumerate(["REVERSIBEL", "MINIM PENGULANGAN", "ALGORITMA BARU"]):
    x = 0.9 + i * 3.7
    rect(s, x, 5.1, 3.35, 0.72, fill=NAVY, line=RGBColor(0x3A, 0x5D, 0x88), rounded=True)
    text(s, x + 0.15, 5.28, 3.05, 0.35, label, 11.5, True, WHITE, align=PP_ALIGN.CENTER)
text(s, 0.9, 6.75, 11.5, 0.3, "React · Vite · Express · Python Tkinter", 11, False, RGBColor(0xA9, 0xC2, 0xE0))

# ---------------------------------------------------------------- 2. Daftar isi
s = new_slide()
header(s, "AGENDA", "Daftar Isi", 2)
agenda = [
    ("01", "Dasar", "Istilah, masalah, dan ketentuan"),
    ("02", "Algoritma", "Nonce, state mixer, feedback, rumus"),
    ("03", "Implementasi", "localStorage (TS) & GUI Python"),
    ("04", "Pengujian", "Self-test dan metrik pengulangan"),
    ("05", "Keamanan", "Batasan & perbandingan standar"),
]
for i, (num, title, sub) in enumerate(agenda):
    y = 1.7 + i * 1.0
    rect(s, 0.55, y, 12.2, 0.82, fill=WHITE, line=LINE, rounded=True)
    text(s, 0.8, y + 0.17, 1.0, 0.45, num, 20, True, BLUE)
    text(s, 1.9, y + 0.2, 3.0, 0.4, title, 16, True, INK)
    text(s, 4.9, y + 0.24, 7.4, 0.35, sub, 13, False, MUTED)

# ---------------------------------------------------------------- 3. Dasar
s = new_slide()
header(s, "DASAR KRIPTOGRAFI", "Istilah & Alur Dasar", 3)
terms = [
    ("Plaintext (P)", "Data asli: JSON proyek yang mudah dibaca"),
    ("Ciphertext (C)", "Data hasil enkripsi yang tidak langsung terbaca"),
    ("Kunci (K)", "Rahasia yang menentukan hasil enkripsi"),
    ("Enkripsi / Dekripsi", "P → C / C → P memakai kunci yang sama"),
]
for i, (term, desc) in enumerate(terms):
    x = 0.55 + (i % 2) * 6.3
    y = 1.7 + (i // 2) * 1.35
    rect(s, x, y, 5.95, 1.15, fill=WHITE, line=LINE, rounded=True)
    text(s, x + 0.2, y + 0.14, 5.5, 0.35, term, 14, True, BLUE)
    text(s, x + 0.2, y + 0.55, 5.5, 0.5, desc, 12.5, False, MUTED)
rect(s, 0.55, 4.6, 12.2, 1.9, fill=LIGHTBLUE, line=LINE, rounded=True)
text(s, 0.8, 4.82, 11.7, 0.35, "Alur dasar", 14, True, NAVY)
text(s, 0.8, 5.3, 11.7, 0.9,
     "Plaintext  →  [kunci + nonce + algoritma]  →  Ciphertext  →  [kunci + nonce]  →  Plaintext",
     15, False, INK, font=MONO)
text(s, 0.8, 5.95, 11.7, 0.35, "JSC-1 memakai kunci yang sama untuk dua arah = cipher simetris.", 12.5, False, MUTED)

# ---------------------------------------------------------------- G1. Bit & Byte
s = new_slide()
header(s, "GLOSARIUM 1", "Bit & Byte", None)
card(s, 0.55, 1.7, 5.9, 4.9, "Bit",
     "• Unit data terkecil\n"
     "• Hanya dua nilai: 0 atau 1\n"
     "• 8 bit = 1 byte\n"
     "• Contoh: 0100 0001",
     accent=BLUE, fill=LIGHTBLUE, body_size=14)
card(s, 6.85, 1.7, 5.9, 4.9, "Byte",
     "• Satuan yang diproses JSC-1\n"
     "• 8 bit → 256 nilai (0…255)\n"
     "• Huruf 'A' = byte 65\n"
     "• 65 = 0100 0001 (biner)",
     accent=GREEN, fill=LIGHTGREEN, body_size=14)
code_box(s, 0.55, 6.0, 12.2, 0.75,
         "1 byte = 8 bit   →   rentang nilai 0..255 = 2^8   →   operasi JSC-1 selalu & 0xFF", size=11.5)

# ---------------------------------------------------------------- G2. Nonce
s = new_slide()
header(s, "GLOSARIUM 2", "Apa itu Nonce?", None)
card(s, 0.55, 1.7, 5.9, 4.9, "Definisi",
     "• Nonce = number used once\n"
     "• 12 byte acak, dibuat tiap enkripsi\n"
     "• Bukan kunci rahasia → boleh dikirim\n"
     "  terang-terangan di depan token\n"
     "• Fungsi: state awal selalu beda, jadi\n"
     "  plaintext sama → ciphertext beda",
     accent=BLUE, fill=LIGHTBLUE, body_size=13.5)
code_box(s, 6.85, 1.7, 5.9, 3.7,
         "# Python\n"
         "import os\n"
         "nonce = os.urandom(12)\n\n"
         "// Browser\n"
         "crypto.getRandomValues(new Uint8Array(12))\n\n"
         "// Node.js\n"
         "crypto.randomBytes(12)", size=11)
rect(s, 6.85, 5.65, 5.9, 0.95, fill=WHITE, line=LINE, rounded=True)
text(s, 7.1, 5.82, 5.4, 0.65,
     "12 byte = 96 bit → 2⁹⁶ kemungkinan (sama seperti AES-GCM).", 12.5, False, MUTED)

# ---------------------------------------------------------------- G3. State
s = new_slide()
header(s, "GLOSARIUM 3", "Apa itu State?", None)
card(s, 0.55, 1.7, 5.9, 4.9, "Definisi",
     "• Kondisi internal sementara cipher\n"
     "• 4 word 32-bit = 128 bit total\n"
     "• Diisi dari kunci + nonce\n"
     "• Diaduk oleh step() setiap 1 byte\n"
     "• Tidak disimpan: dekripsi membangun\n"
     "  ulang state yang sama dari nonce",
     accent=BLUE, fill=LIGHTBLUE, body_size=13.5)
code_box(s, 6.85, 1.7, 5.9, 4.9,
         "w = [0x4A454B31, 0x53415020,\n"
         "     0x43495048, 0x52313021]\n\n"
         "for b in key + nonce + [len(key)]:\n"
         "    w = step(w, b)\n\n"
         "for b in FINALIZERS:\n"
         "    w = step(w, b)\n\n"
         "# w = state awal (4 word)", size=11.5)

# ---------------------------------------------------------------- G4. Mod 256
s = new_slide()
header(s, "GLOSARIUM 4", "Apa itu Mod 256?", None)
card(s, 0.55, 1.7, 5.9, 4.9, "Artinya",
     "• mod = sisa pembagian\n"
     "• x mod 256 → hasil 0…255\n"
     "• Byte hanya muat 0…255, jadi hasil\n"
     "  yang lebih besar dibungkus kembali\n"
     "• Di kode ditulis & 0xFF (= mod 256)",
     accent=GREEN, fill=LIGHTGREEN, body_size=13.5)
table(s, 6.85, 1.7, 5.9, 3.1, [
    ("Perhitungan", "Hasil"),
    ("300 mod 256", "44"),
    ("(65 + 200) mod 256", "9"),
    ("(65 + 179) mod 256", "244"),
    ("(67 + 164) mod 256", "231"),
], widths=[4.0, 1.9], size=12)
code_box(s, 6.85, 5.05, 5.9, 1.55,
         "Enkripsi : C = (P + K) mod 256\n"
         "Dekripsi : P = (C - K) mod 256", size=12)

# ---------------------------------------------------------------- G4B. 0xFF
s = new_slide()
header(s, "GLOSARIUM 4B", "Apa itu 0xFF?", None)
card(s, 0.55, 1.7, 5.9, 2.7, "Artinya",
     "• 0x = awalan heksadesimal (basis 16)\n"
     "• FF = 15×16 + 15 = 255 desimal\n"
     "• Biner: 1111 1111 (8 bit semua 1)\n"
     "• = nilai terbesar dalam satu byte",
     accent=BLUE, fill=LIGHTBLUE, body_size=13)
table(s, 6.85, 1.7, 5.9, 2.7, [
    ("Heksa", "Desimal", "Biner"),
    ("0x00", "0", "0000 0000"),
    ("0x41", "65", "0100 0001"),
    ("0xFF", "255", "1111 1111"),
], widths=[1.6, 1.8, 2.5], size=12)
code_box(s, 0.55, 4.65, 12.2, 2.0,
         "0x123 & 0xFF       = 0x23  (35)   -> buang bit tinggi\n"
         "300 & 0xFF         = 44             -> sama seperti mod 256\n"
         "(65 + 200) & 0xFF  = 9\n"
         "C = (P + K) & 0xFF                 -> hasil selalu 0..255", size=11.5)
text(s, 0.55, 6.75, 12.2, 0.3,
     "Catatan: di JS, -1 % 256 = -1 tetapi -1 & 0xFF = 255 — itulah sebabnya JSC-1 memakai & 0xFF.", 12, False, MUTED)

# ---------------------------------------------------------------- G5. Sintaks
s = new_slide()
header(s, "GLOSARIUM 5", "Contoh Sintaks Inti", None)
text(s, 0.55, 1.6, 5.9, 0.3, "Python", 14, True, BLUE)
code_box(s, 0.55, 2.0, 5.9, 4.6,
         "nonce = os.urandom(12)\n"
         "w = init_state(key, nonce)\n"
         "prev = nonce[0]\n\n"
         "for i, p in enumerate(plain):\n"
         "    ks, w = next_key_byte(w, key, i, prev)\n"
         "    c = (p + ks) & 0xFF\n"
         "    out.append(c)\n"
         "    prev = c", size=11)
text(s, 6.85, 1.6, 5.9, 0.3, "TypeScript (browser)", 14, True, BLUE)
code_box(s, 6.85, 2.0, 5.9, 4.6,
         "const nonce = crypto.getRandomValues(\n"
         "  new Uint8Array(12));\n"
         "let w = initState(key, nonce);\n"
         "let prev = nonce[0];\n\n"
         "for (let i = 0; i < plain.length; i++) {\n"
         "  const [ks, nextW] = nextKeyByte(w, key, i, prev);\n"
         "  w = nextW;\n"
         "  body[i] = (plain[i] + ks) & 0xff;\n"
         "  prev = body[i];\n"
         "}", size=10.5)

# ---------------------------------------------------------------- G6. Rumus
s = new_slide()
header(s, "GLOSARIUM 6", "Ringkasan Rumus Keystream", None)
code_box(s, 0.55, 1.7, 12.2, 1.5,
         "K[i] = ( a ^ (b >> 7) ^ (c >> 13) ^ d ^ key[i mod m] ^ (i & 0xFF) ^ C[i-1] ) & 0xFF", size=13)
table(s, 0.55, 3.4, 7.0, 3.2, [
    ("Suku", "Sumber nilai"),
    ("a, b, c, d", "4 word state hasil step()"),
    ("b >> 7", "word ke-2 digeser kanan 7"),
    ("c >> 13", "word ke-3 digeser kanan 13"),
    ("key[i mod m]", "kunci berulang, m = panjang kunci"),
    ("i & 0xFF", "posisi byte (0…255)"),
    ("C[i-1]", "ciphertext sebelumnya"),
], widths=[2.6, 4.4], size=11.5)
card(s, 7.9, 3.4, 4.85, 3.2, "Contoh i = 1",
     "prev = C[0] = 244\n"
     "K[1] = 83\n"
     "P[1] = 'B' = 66\n"
     "C[1] = (66 + 83) mod 256 = 149\n\n"
     "& 0xFF = mod 256",
     accent=BLUE, fill=LIGHTBLUE, body_size=12.5)

# ---------------------------------------------------------------- 4. Latar
s = new_slide()
header(s, "LATAR BELAKANG", "Masalah & Kebutuhan", 4)
card(s, 0.55, 1.7, 5.9, 4.9, "Sebelumnya",
     "• Proyek animasi disimpan di localStorage\n"
     "• Isinya JSON plaintext: judul, goresan, gambar, audio\n"
     "• Siapa pun yang membuka browser bisa membaca & mengubah\n"
     "• Tidak ada perlindungan kerahasiaan data lokal",
     accent=RED, fill=LIGHTRED, body_size=14)
card(s, 6.85, 1.7, 5.9, 4.9, "Yang dibutuhkan",
     "• Bisa dikembalikan ke plaintext semula\n"
     "• Ciphertext tidak menunjukkan pola huruf berulang\n"
     "• Algoritma baru, bukan sekadar gabungan lama\n"
     "• Ada aplikasi Python sederhana untuk mencoba",
     accent=BLUE, fill=LIGHTBLUE, body_size=14)

# ---------------------------------------------------------------- 5. Tujuan
s = new_slide()
header(s, "TUJUAN", "Empat Ketentuan", 5)
items = [
    ("01", "Reversibel", "Plaintext → ciphertext → plaintext\ntanpa kehilangan data."),
    ("02", "Minim pengulangan", "Nonce acak + state mixer + feedback\nmenghilangkan pola berulang."),
    ("03", "Algoritma baru", "JSC-1 dirancang khusus, bukan\ngabungan Caesar + Vigenère."),
    ("04", "Aplikasi Python", "GUI Tkinter untuk enkripsi/dekripsi\nteks dan file."),
]
for i, (num, title, body) in enumerate(items):
    x = 0.55 + (i % 2) * 6.3
    y = 1.7 + (i // 2) * 2.5
    rect(s, x, y, 5.95, 2.2, fill=WHITE, line=LINE, rounded=True)
    text(s, x + 0.2, y + 0.18, 1.0, 0.5, num, 24, True, BLUE)
    text(s, x + 1.2, y + 0.22, 4.5, 0.4, title, 16, True, INK)
    text(s, x + 1.2, y + 0.72, 4.5, 1.2, body, 13, False, MUTED)

# ---------------------------------------------------------------- 6. Klasik
s = new_slide()
header(s, "PERBANDINGAN", "Kenapa bukan Caesar / Vigenère?", 6)
card(s, 0.55, 1.7, 3.85, 3.6, "Caesar",
     "• Hanya 26 kemungkinan kunci\n"
     "• Brute force sangat mudah\n"
     "• Huruf yang sama tetap jadi\nciphertext yang sama",
     accent=FAINT, body_size=13)
card(s, 4.72, 1.7, 3.85, 3.6, "Vigenère",
     "• Kunci berulang menimbulkan pola\n"
     "• Metode Kasiski / IoC memecahkannya\n"
     "• Tanpa nonce, pesan sama →\nciphertext sama",
     accent=FAINT, body_size=13)
card(s, 8.9, 1.7, 3.85, 3.6, "JSC-1",
     "• Nonce acak tiap enkripsi\n"
     "• State berubah setiap byte\n"
     "• Ciphertext sebelumnya jadi\nbagian dari kunci berikutnya",
     accent=BLUE, fill=LIGHTBLUE, body_size=13)
rect(s, 0.55, 5.6, 12.2, 0.85, fill=WHITE, line=LINE, rounded=True)
text(s, 0.8, 5.8, 11.7, 0.5,
     "Catatan: Caesar & Vigenère hanya dipakai sebagai perbandingan konsep — tidak digabung ke dalam JSC-1.",
     14, False, MUTED)

# ---------------------------------------------------------------- 7. Ancaman
s = new_slide()
header(s, "MODEL ANCAMAN", "Apa yang Dicegah & Tidak", 7)
card(s, 0.55, 1.7, 5.9, 4.9, "Dicegah",
     "• Orang yang membuka DevTools dan\n  melihat localStorage secara kasual\n"
     "• Pola berulang pada data (mis. \"AAAA\")\n"
     "• Peniruan ciphertext dari pesan lain\n  karena tiap enkripsi memakai nonce baru",
     accent=GREEN, fill=LIGHTGREEN, body_size=13.5)
card(s, 6.85, 1.7, 5.9, 4.9, "Tidak dicegah",
     "• Pemilik perangkat yang menemukan kunci\n  di source code / environment\n"
     "• Perubahan ciphertext (tidak ada MAC)\n"
     "• Serangan kriptanalitik serius & TLS/\n  man-in-the-middle",
     accent=RED, fill=LIGHTRED, body_size=13.5)
text(s, 0.55, 6.75, 12.2, 0.3,
     "Fokus: kerahasiaan data lokal, bukan otentikasi atau keamanan jaringan.", 12.5, True, MUTED)

# ---------------------------------------------------------------- 8. Arsitektur
s = new_slide()
header(s, "ARSITEKTUR", "Gambaran Umum JSC-1", 8)
steps = [
    ("KUNCI + NONCE", "string + 12 byte acak"),
    ("STATE MIXER", "4 word · 32-bit"),
    ("KEYSTREAM", "1 byte per langkah"),
    ("C = P + K", "mod 256, + feedback"),
    ("BASE64URL", "disimpan di localStorage"),
]
x = 0.55
for i, (title, sub) in enumerate(steps):
    rect(s, x, 2.1, 2.25, 1.65, fill=WHITE, line=LINE, rounded=True)
    text(s, x + 0.1, 2.3, 2.05, 0.35, title, 12.5, True, BLUE, align=PP_ALIGN.CENTER)
    text(s, x + 0.1, 2.8, 2.05, 0.7, sub, 11, False, MUTED, align=PP_ALIGN.CENTER)
    if i < len(steps) - 1:
        arrow(s, x + 2.32, 2.78)
    x += 2.55
rect(s, 0.55, 4.4, 12.2, 1.5, fill=LIGHTBLUE, line=LINE, rounded=True)
text(s, 0.8, 4.62, 11.7, 0.4, "Arah dekripsi (kebalikan)", 14, True, NAVY)
text(s, 0.8, 5.05, 11.7, 0.6,
     "base64url → nonce + ciphertext → state mixer yang sama → Kᵢ → Pᵢ = (Cᵢ − Kᵢ) mod 256",
     14, False, INK, font=MONO)

# ---------------------------------------------------------------- 9. Parameter
s = new_slide()
header(s, "SPESIFIKASI", "Parameter & Format Token", 9)
table(s, 0.55, 1.7, 6.4, 4.8, [
    ("Parameter", "Nilai / Fungsi"),
    ("Kunci", "String UTF-8, bebas panjang"),
    ("Nonce", "12 byte acak per enkripsi"),
    ("State", "4 word 32-bit (128 bit)"),
    ("Satuan", "1 byte per langkah"),
    ("Operasi", "Penjumlahan mod 256"),
    ("Output", "nonce + ciphertext → base64url"),
], widths=[2.4, 4.0], size=12)
code_box(s, 7.25, 1.7, 5.5, 2.5,
         "TOKEN = base64url(\n"
         "  NONCE[12] || CIPHERTEXT[n]\n"
         ")\n\n"
         "contoh: AAECAwQFBgcICQoL9JXn_O8", size=11.5)
card(s, 7.25, 4.45, 5.5, 2.05, "Kenapa nonce di depan?",
     "Dekripsi perlu nonce yang sama untuk membangun state. Menyimpan nonce di dalam token membuat proses mandiri.",
     accent=BLUE, fill=LIGHTBLUE, body_size=12.5)

# ---------------------------------------------------------------- 10. Kunci
s = new_slide()
header(s, "MEKANISME KUNCI", "Kunci Rahasia", 10)
card(s, 0.55, 1.7, 5.9, 4.9, "Sumber kunci",
     "• Diambil dari VITE_STORAGE_CIPHER_KEY\n"
     "• Default: JejakSayap-Local-2026\n"
     "• Kunci UTF-8, tidak dibatasi panjang\n"
     "• Nilai harus sama di TypeScript & Python\n  agar token bisa saling dibaca",
     accent=BLUE, fill=LIGHTBLUE, body_size=13.5)
code_box(s, 6.85, 1.7, 5.9, 3.1,
         "function getKey() {\n"
         "  const raw = import.meta.env\n"
         "    .VITE_STORAGE_CIPHER_KEY\n"
         "    ?? 'JejakSayap-Local-2026';\n"
         "  return new TextEncoder().encode(raw);\n"
         "}", size=11.5)
rect(s, 6.85, 5.05, 5.9, 1.5, fill=WHITE, line=LINE, rounded=True)
text(s, 7.1, 5.25, 5.4, 1.1,
     "Kunci masuk ke init_state() bersama nonce.\nKunci juga dipakai tiap byte: key[i mod panjang].",
     13, False, MUTED)

# ---------------------------------------------------------------- 11. Nonce
s = new_slide()
header(s, "MEKANISME 1", "Nonce Acak 12 Byte", 11)
card(s, 0.55, 1.7, 5.6, 4.9, "Ide",
     "• Setiap enkripsi mengambil 12 byte acak\n"
     "• crypto.getRandomValues() di browser\n"
     "• os.urandom() di Python\n"
     "• Nonce jadi bagian state awal & ditaruh\n  di depan ciphertext\n"
     "• Efek: plaintext sama → ciphertext beda",
     accent=BLUE, fill=LIGHTBLUE, body_size=13.5)
text(s, 6.5, 1.75, 6.2, 0.35, 'Contoh: plaintext "AAAAAAAA" dua kali', 14, True, INK)
code_box(s, 6.5, 2.2, 6.25, 2.4,
         "enkripsi #1\nLW_dPqMrMngn5ClQTeIVJ1nxcp0\n\n"
         "enkripsi #2\nvlncbskQfs0mDtP1p7Y6y93nJZM")
rect(s, 6.5, 4.85, 6.25, 1.6, fill=WHITE, line=LINE, rounded=True)
text(s, 6.75, 5.05, 5.8, 1.2,
     "Ruang nonce 12 byte = 2⁹⁶ kemungkinan.\n"
     "Peluang nonce sama sangat kecil.",
     13, False, MUTED)

# ---------------------------------------------------------------- 12. Init state
s = new_slide()
header(s, "MEKANISME 2A", "Inisialisasi State", 12)
card(s, 0.55, 1.7, 5.6, 4.9, "Tiga tahap",
     "1. Mulai dari 4 konstanta JSC-1:\n"
     "   JEK1 | SAP  | CIPH | R10!\n"
     "2. Masukkan seed: kunci || nonce ||\n"
     "   panjang kunci (1 byte)\n"
     "3. Tambah 8 konstanta finalisasi:\n"
     "   9E 37 79 BE AD 10 CE FA",
     accent=BLUE, fill=LIGHTBLUE, body_size=13)
code_box(s, 6.5, 1.7, 6.25, 4.9,
         "w = [0x4A454B31, 0x53415020,\n"
         "     0x43495048, 0x52313021]\n\n"
         "for b in key + nonce + [len(key)]:\n"
         "    w = step(w, b)\n\n"
         "for b in [0x9E,0x37,0x79,0xBE,\n"
         "          0xAD,0x10,0xCE,0xFA]:\n"
         "    w = step(w, b)", size=11.5)

# ---------------------------------------------------------------- 13. Mixer
s = new_slide()
header(s, "MEKANISME 2B", "State Mixer: rotl & step", 13)
card(s, 0.55, 1.7, 5.2, 4.9, "Fungsi rotl",
     "• rotl(x, n) = rotate-left 32 bit\n"
     "• Bit yang keluar masuk kembali ke kiri\n"
     "• Contoh: rotl(0x80000001, 1)\n"
     "  = 0x00000003\n"
     "• Dipakai pada 3, 7, 11, 13, 17 bit",
     accent=BLUE, fill=LIGHTBLUE, body_size=13)
code_box(s, 6.1, 1.7, 6.65, 4.9,
         "def step(w, x):\n"
         "    a,b,c,d = w\n"
         "    t  = rotl(a ^ d, 3) ^ x\n"
         "    na = (b + rotl(c, 7)) & MASK\n"
         "    nb = (c ^ rotl(t, 11)) & MASK\n"
         "    nc = (d + rotl(t ^ na, 13)) & MASK\n"
         "    nd = (t + rotl(na, 17)) & MASK\n"
         "    return [na, nb, nc, nd]\n\n"
         "# x = kunci[i] ^ posisi ^ C[i-1]", size=11.5)

# ---------------------------------------------------------------- 14. Rumus keystream
s = new_slide()
header(s, "MEKANISME 2C", "Rumus Keystream per Byte", 14)
table(s, 0.55, 1.7, 6.5, 4.9, [
    ("Suku", "Sumber"),
    ("a", "word state ke-1"),
    ("b >>> 7", "word ke-2,geser kanan 7"),
    ("c >>> 13", "word ke-3,geser kanan 13"),
    ("d", "word state ke-4"),
    ("key[i mod m]", "kunci berulang"),
    ("i & 0xFF", "posisi byte"),
    ("C[i-1]", "feedback ciphertext"),
], widths=[2.6, 3.9], size=12)
code_box(s, 7.35, 1.7, 5.4, 2.5,
         "K[i] = ( a ^ (b>>7) ^ (c>>13)\n"
         "         ^ d ^ key[i%m]\n"
         "         ^ (i & 0xFF) ^ C[i-1]\n"
         "       ) & 0xFF", size=11.5)
card(s, 7.35, 4.45, 5.4, 2.05, "Mengapa di-XOR?",
     "XOR menyatukan tujuh sumber menjadi satu byte. Semua suku berubah tiap langkah, sehingga K[i] tidak berulang.",
     accent=BLUE, fill=LIGHTBLUE, body_size=12.5)

# ---------------------------------------------------------------- 15. Feedback
s = new_slide()
header(s, "MEKANISME 3", "Feedback Ciphertext", 15)
card(s, 0.55, 1.7, 6.0, 4.9, "Ide",
     "• C[i-1] ikut menentukan K[i]\n"
     "• Enkripsi: prev = C[i-1]\n"
     "• Dekripsi: prev = C[i-1] dari ciphertext\n"
     "• Karena nilai prev sama di kedua arah,\n"
     "  K[i] identik → dekripsi pas\n"
     "• Satu byte berubah merambat ke byte\n  berikutnya (difusi)",
     accent=GREEN, fill=LIGHTGREEN, body_size=13)
code_box(s, 6.9, 1.7, 5.85, 2.4,
         "K[i] = mixer(state, key, i, C[i-1])\n"
         "C[i] = (P[i] + K[i]) mod 256\n"
         "prev = C[i]  # untuk langkah berikut", size=11.5)
rect(s, 6.9, 4.35, 5.85, 2.25, fill=WHITE, line=LINE, rounded=True)
text(s, 7.15, 4.55, 5.4, 1.8,
     "Contoh nilai prev dari hitungan nyata:\n"
     "0 → 244 → 149 → 231 → 252\n\n"
     "Nilai prev terus berubah walaupun\n"
     "plaintextnya berulang.",
     13, False, INK)

# ---------------------------------------------------------------- 16. Contoh hitung
s = new_slide()
header(s, "CONTOH PERHITUNGAN", "Lima Byte Pertama (Angka Nyata)", 16)
text(s, 0.55, 1.55, 12.2, 0.3,
     "Kunci = JejakSayap-Local-2026 · nonce = 00 01 02 ... 0B · plaintext = ABCDE", 12, False, MUTED)
table(s, 0.55, 1.95, 12.2, 3.3, [
    ("i", "P", "C[i-1]", "K[i]", "C[i] = (P+K) mod 256", "Hex"),
    ("0", "A (65)", "0", "179", "244", "0xF4"),
    ("1", "B (66)", "244", "83", "149", "0x95"),
    ("2", "C (67)", "149", "164", "231", "0xE7"),
    ("3", "D (68)", "231", "184", "252", "0xFC"),
    ("4", "E (69)", "252", "170", "239", "0xEF"),
], widths=[0.7, 1.6, 1.6, 1.4, 5.1, 1.8], size=12)
code_box(s, 0.55, 5.5, 12.2, 1.2,
         "nonce      = 00 01 02 03 04 05 06 07 08 09 0A 0B\n"
         "ciphertext = F4 95 E7 FC EF   →   token = AAECAwQFBgcICQoL9JXn_O8", size=11.5)

# ---------------------------------------------------------------- 17. Reversibel
s = new_slide()
header(s, "REVERSIBILITAS", "Enkripsi ↔ Dekripsi", 17)
rect(s, 0.55, 1.8, 5.85, 4.6, fill=LIGHTBLUE, line=LINE, rounded=True)
text(s, 0.85, 2.05, 5.3, 0.4, "ENKRIPSI", 16, True, BLUE)
text(s, 0.85, 2.7, 5.3, 1.6,
     "1. Ambil nonce acak 12 byte\n"
     "2. init_state(kunci, nonce)\n"
     "3. Untuk tiap byte i:\n"
     "   K[i] = keystream(state,i,C[i-1])\n"
     "   C[i] = (P[i] + K[i]) mod 256\n"
     "4. prev = C[i]",
     13.5, False, INK)
text(s, 0.85, 5.45, 5.3, 0.6, "Hasil: nonce + ciphertext → base64url", 13, True, BLUE)
rect(s, 6.9, 1.8, 5.85, 4.6, fill=LIGHTGREEN, line=LINE, rounded=True)
text(s, 7.2, 2.05, 5.3, 0.4, "DEKRIPSI", 16, True, GREEN)
text(s, 7.2, 2.7, 5.3, 1.6,
     "1. Pisahkan 12 byte nonce\n"
     "2. init_state(kunci, nonce) — sama\n"
     "3. Untuk tiap byte i:\n"
     "   K[i] = keystream(state,i,C[i-1])\n"
     "   P[i] = (C[i] − K[i]) mod 256\n"
     "4. prev = C[i]",
     13.5, False, INK)
text(s, 7.2, 5.45, 5.3, 0.6, "Hasil: plaintext persis seperti semula", 13, True, GREEN)

# ---------------------------------------------------------------- 18. Base64url
s = new_slide()
header(s, "PENYIMPANAN", "Base64url: Encoding, Bukan Enkripsi", 18)
card(s, 0.55, 1.7, 5.9, 4.9, "Fungsinya",
     "• Mengubah byte biner menjadi string aman\n"
     "• Alfabet: A–Z a–z 0–9 - _\n"
     "• 3 byte → 4 karakter\n"
     "• Tidak ada kunci rahasia\n"
     "• Siapa pun bisa mendekode → BUKAN\n  lapisan keamanan tambahan",
     accent=RED, fill=LIGHTRED, body_size=13.5)
code_box(s, 6.85, 1.7, 5.9, 2.6,
         "blob = nonce || ciphertext\n"
         "token = base64url(blob)\n\n"
         "F4 95 E7 ... → 9JXn_O8...", size=11.5)
rect(s, 6.85, 4.55, 5.9, 2.05, fill=WHITE, line=LINE, rounded=True)
text(s, 7.1, 4.75, 5.4, 1.6,
     "Kerahasiaan berasal dari JSC-1.\n"
     "Base64url hanya membuat token bisa\n"
     "disimpan sebagai string localStorage.",
     13, False, MUTED)

# ---------------------------------------------------------------- 19. Web
s = new_slide()
header(s, "IMPLEMENTASI WEB", "Enkripsi localStorage", 19)
card(s, 0.55, 1.7, 5.4, 2.35, "Yang dienkripsi",
     "• jejak-sayap-active-project-v1\n"
     "• jejak-sayap-saved-library-v1\n"
     "• Kunci: VITE_STORAGE_CIPHER_KEY",
     accent=BLUE, fill=LIGHTBLUE, body_size=13)
card(s, 0.55, 4.25, 5.4, 2.35, "Kompatibilitas",
     "• Data lama plaintext tetap terbaca\n"
     "• Saat disimpan, ditulis ulang terenkripsi\n"
     "• Token rusak diabaikan (fallback aman)",
     accent=GREEN, fill=LIGHTGREEN, body_size=13)
code_box(s, 6.3, 1.7, 6.45, 4.9,
         "// Menyimpan\n"
         "localStorage.setItem(KEY,\n"
         "  encryptForStorage(project));\n\n"
         "// Membaca\n"
         "const plain = decryptFromStorage(\n"
         "  localStorage.getItem(KEY));\n"
         "const project = parseProjectJson(plain);\n\n"
         "// Kunci default\n"
         "JejakSayap-Local-2026", size=12)

# ---------------------------------------------------------------- 20. GUI
s = new_slide()
header(s, "APLIKASI PYTHON", "GUI Tkinter Sederhana", 20)
rect(s, 1.1, 1.7, 11.1, 5.05, fill=WHITE, line=BLUE, rounded=True, radius=0.03)
rect(s, 1.1, 1.7, 11.1, 0.48, fill=INK, line=None)
text(s, 1.35, 1.82, 10.6, 0.3, "Jejak Sayap Cipher (JSC-1)", 13, True, WHITE)
text(s, 1.4, 2.38, 2.0, 0.3, "Kunci rahasia:", 12, False, MUTED)
rect(s, 3.4, 2.3, 8.4, 0.42, fill=BG, line=LINE, rounded=True)
text(s, 3.6, 2.38, 8.0, 0.3, "JejakSayap-Local-2026", 11.5, False, INK, font=MONO)
text(s, 1.4, 2.98, 4.5, 0.3, "Plaintext", 12, True, BLUE)
text(s, 7.1, 2.98, 4.5, 0.3, "Ciphertext (base64url)", 12, True, BLUE)
rect(s, 1.4, 3.32, 5.0, 1.75, fill=BG, line=LINE, rounded=True)
text(s, 1.6, 3.5, 4.6, 1.4, "ABCDE\njejak sayap jejak sayap", 12.5, False, INK, font=MONO)
rect(s, 7.1, 3.32, 4.7, 1.75, fill=BG, line=LINE, rounded=True)
text(s, 7.3, 3.5, 4.3, 1.4, "AAECAwQFBgcICQoL9JXn_O8\n_KUGmaz-3Log-T3Ch-ssZWgushXt...", 10.5, False, INK, font=MONO)
labels = ["Enkripsi", "Dekripsi", "Tukar", "Salin", "File", "Bersihkan"]
for i, label in enumerate(labels):
    x = 1.4 + i * 1.78
    rect(s, x, 5.28, 1.62, 0.48, fill=LIGHTBLUE if i < 2 else BG, line=LINE, rounded=True)
    text(s, x + 0.05, 5.4, 1.52, 0.25, label, 10.5, i < 2, NAVY if i < 2 else MUTED, align=PP_ALIGN.CENTER)
text(s, 1.4, 6.03, 10.4, 0.35, "Status: Cipher unik = 59% · run terpanjang = 2 · plaintext kembali utuh", 11.5, False, GREEN)

# ---------------------------------------------------------------- 21. Pengujian
s = new_slide()
header(s, "PENGUJIAN", "Hasil Self-Test & Metrik", 21)
table(s, 0.55, 1.7, 7.0, 2.1, [
    ("Metrik (40 × huruf A)", "Plaintext", "Ciphertext"),
    ("Barisan identik terpanjang", "40", "2"),
    ("Rasio karakter unik", "3%", "59%"),
], widths=[3.4, 1.8, 1.8], size=12)
card(s, 7.9, 1.7, 4.85, 4.9, "Daftar PASS",
     "✓ Round-trip teks & emoji\n"
     "✓ Nonce berbeda → token berbeda\n"
     "✓ Ciphertext lebih beragam\n"
     "✓ Pengulangan karakter turun\n"
     "✓ Enkripsi/dekripsi file",
     accent=GREEN, fill=LIGHTGREEN, body_size=14)
rect(s, 0.55, 4.05, 7.0, 2.55, fill=WHITE, line=LINE, rounded=True)
text(s, 0.8, 4.3, 6.5, 2.0,
     "Arti metrik:\n"
     "• max run = barisan karakter sama terpanjang\n"
     "• unik = jumlah karakter berbeda / panjang teks\n"
     "• Cipher jauh lebih beragam → pola hilang\n"
     "• Dekripsi tetap mengembalikan plaintext utuh",
     13, False, INK)

# ---------------------------------------------------------------- 22. Analisis
s = new_slide()
header(s, "ANALISIS KEAMANAN", "Yang Dicapai & Yang Tidak", 22)
card(s, 0.55, 1.7, 5.9, 4.9, "Yang dicapai",
     "• Kerahasiaan data lokal dari pembacaan kasual\n"
     "• Tidak ada pola berulang yang terlihat\n"
     "• Proses sepenuhnya reversibel\n"
     "• Mudah dipelajari & dimodifikasi\n"
     "• Token berbeda tiap enkripsi",
     accent=GREEN, fill=LIGHTGREEN, body_size=13.5)
card(s, 6.85, 1.7, 5.9, 4.9, "Yang tidak",
     "• Bukan algoritma standar / teraudit\n"
     "• Tidak ada MAC → perubahan tidak terdeteksi\n"
     "• Kunci di browser bisa diambil pemiliknya\n"
     "• Bukan pengganti HTTPS/TLS\n"
     "• Rentan kriptanalisis serius",
     accent=RED, fill=LIGHTRED, body_size=13.5)

# ---------------------------------------------------------------- 23. Standar
s = new_slide()
header(s, "PERBANDINGAN STANDAR", "JSC-1 vs Praktik Produksi", 23)
table(s, 0.55, 1.7, 12.2, 4.9, [
    ("Aspek", "JSC-1 (edukatif)", "Produksi (disarankan)"),
    ("Algoritma", "Stream cipher buatan sendiri", "AES-GCM / ChaCha20-Poly1305"),
    ("Kunci", "String, default di env", "KDF: Argon2id / scrypt"),
    ("Integritas", "Tidak ada", "AEAD tag / HMAC"),
    ("Nonce", "12 byte acak", "12 byte acak, unik per pesan"),
    ("Transport", "Tergantung hosting", "HTTPS / TLS wajib"),
    ("Status", "Untuk pembelajaran", "Untuk data sungguhan"),
], widths=[2.2, 4.7, 5.3], size=12)
text(s, 0.55, 6.75, 12.2, 0.3,
     "Kesimpulan: JSC-1 menjawab ketentuan tugas; untuk sistem nyata pakai library teruji.", 12.5, True, MUTED)

# ---------------------------------------------------------------- 24. Penutup
s = new_slide(INK)
rect(s, 0, 0, 0.16, 7.5, fill=BLUE, line=None)
text(s, 0.9, 0.8, 11.5, 0.35, "PENUTUP", 12, True, RGBColor(0xA9, 0xC2, 0xE0))
text(s, 0.9, 1.3, 11.5, 0.7, "Cara Menjalankan", 32, True, WHITE)
code_box(s, 0.9, 2.3, 7.2, 3.1,
         "cd jejak-sayap\n"
         "npm install\n"
         "npm run dev\n\n"
         "cd python-app\n"
         "python jejak_sayap_app.py\n"
         "python jejak_sayap_cipher.py --selftest", size=13)
card(s, 8.5, 2.3, 3.9, 3.1, "Repository",
     "github.com/\nksatriaosha72-ship-it/\njejak-sayap\n\nCommit terbaru: lihat git log",
     accent=BLUE, fill=WHITE, title_size=14, body_size=12)
text(s, 0.9, 6.3, 11.5, 0.5, "Terima kasih — ada pertanyaan?", 20, True, RGBColor(0x7E, 0xA8, 0xE0))
text(s, 0.9, 6.95, 11.5, 0.25, "JSC-1 · Jejak Sayap Cipher v1", 10, False, RGBColor(0xA9, 0xC2, 0xE0))

prs.save(OUT)
print(f"Tersimpan: {OUT}")
print(f"Jumlah slide: {len(prs.slides)}")
