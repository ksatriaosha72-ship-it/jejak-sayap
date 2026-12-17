#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""Membuat presentasi PPTX penjelasan JSC-1 (Jejak Sayap Cipher)."""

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


def new_slide(bg=BG):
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


def header(slide, kicker, title, page):
    text(slide, 0.55, 0.32, 11.5, 0.3, kicker, 10.5, True, BLUE)
    text(slide, 0.55, 0.62, 12.2, 0.6, title, 27, True, INK)
    rect(slide, 0.55, 1.38, 12.2, 0.022, fill=LINE, line=None)
    text(slide, 0.55, 7.06, 9.5, 0.25, "JSC-1 · Jejak Sayap · Kriptografi untuk localStorage", 9, False, FAINT)
    text(slide, 12.0, 7.06, 0.75, 0.25, str(page), 9, False, FAINT, align=PP_ALIGN.RIGHT)


def arrow(slide, x, y, w=0.42, h=0.22):
    shape = slide.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, Inches(x), Inches(y), Inches(w), Inches(h))
    shape.fill.solid()
    shape.fill.fore_color.rgb = BLUE
    shape.line.fill.background()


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

# ---------------------------------------------------------------- 2. Latar
s = new_slide()
header(s, "LATAR BELAKANG", "Masalah & Kebutuhan", 2)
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

# ---------------------------------------------------------------- 3. Tujuan
s = new_slide()
header(s, "TUJUAN", "Empat Ketentuan", 3)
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

# ---------------------------------------------------------------- 4. Kenapa bukan klasik
s = new_slide()
header(s, "PERBANDINGAN", "Kenapa bukan Caesar / Vigenère?", 4)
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

# ---------------------------------------------------------------- 5. Arsitektur
s = new_slide()
header(s, "ARSITEKTUR", "Gambaran Umum JSC-1", 5)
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

# ---------------------------------------------------------------- 6. Nonce
s = new_slide()
header(s, "MEKANISME 1", "Nonce Acak 12 Byte", 6)
card(s, 0.55, 1.7, 5.6, 4.9, "Ide",
     "• Setiap enkripsi mengambil 12 byte acak\n"
     "• Nonce digabung dengan kunci saat inisialisasi state\n"
     "• Nonce ditaruh di depan ciphertext\n"
     "• Efek: plaintext sama → ciphertext berbeda tiap kali",
     accent=BLUE, fill=LIGHTBLUE, body_size=14)
text(s, 6.5, 1.75, 6.2, 0.35, "Contoh: plaintext \"AAAAAAAA\" dua kali", 14, True, INK)
code_box(s, 6.5, 2.2, 6.25, 2.4,
         "enkripsi #1\nLW_dPqMrMngn5ClQTeIVJ1nxcp0\n\n"
         "enkripsi #2\nvlncbskQfs0mDtP1p7Y6y93nJZM")
rect(s, 6.5, 4.85, 6.25, 1.6, fill=WHITE, line=LINE, rounded=True)
text(s, 6.75, 5.05, 5.8, 1.2,
     "Keduanya berasal dari plaintext identik,\nnamun tokennya berbeda karena nonce berbeda.",
     13, False, MUTED)

# ---------------------------------------------------------------- 7. State mixer
s = new_slide()
header(s, "MEKANISME 2", "State Mixer 4 Word (32-bit)", 7)
card(s, 0.55, 1.7, 5.2, 4.9, "Konsep",
     "• State = 4 word 32-bit:\n  [JEK1, SAP , CIPH, R10!]\n"
     "• Diaduk oleh kunci + nonce + 8 konstanta\n"
     "• Setiap byte memanggil step() sekali\n"
     "• rotl = rotate-left 32 bit",
     accent=BLUE, fill=LIGHTBLUE, body_size=13.5)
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

# ---------------------------------------------------------------- 8. Feedback
s = new_slide()
header(s, "MEKANISME 3", "Feedback Ciphertext", 8)
card(s, 0.55, 1.7, 6.0, 4.9, "Ide",
     "• Byte ciphertext sebelumnya (Cᵢ₋₁) ikut\n  menentukan keystream byte berikutnya\n"
     "• Perubahan 1 byte merambat ke byte\n  setelahnya (difusi)\n"
     "• Huruf berulang tidak menghasilkan\n  byte ciphertext yang sama",
     accent=GREEN, fill=LIGHTGREEN, body_size=14)
code_box(s, 6.9, 1.7, 5.85, 2.4,
         "Kᵢ = mixer(state, kunci, i, Cᵢ₋₁)\n"
         "Cᵢ = (Pᵢ + Kᵢ) mod 256\n"
         "sebelum = Cᵢ₋₁")
rect(s, 6.9, 4.35, 5.85, 2.25, fill=WHITE, line=LINE, rounded=True)
text(s, 7.15, 4.55, 5.4, 1.8,
     "Dekripsi memakai Cᵢ₋₁ yang sama persis\n"
     "dari ciphertext, sehingga Kᵢ identik dan\n"
     "plaintext kembali utuh:\n"
     "Pᵢ = (Cᵢ − Kᵢ) mod 256",
     13.5, False, INK)

# ---------------------------------------------------------------- 9. Reversibel
s = new_slide()
header(s, "REVERSIBILITAS", "Enkripsi ↔ Dekripsi", 9)
rect(s, 0.55, 1.8, 5.85, 4.6, fill=LIGHTBLUE, line=LINE, rounded=True)
text(s, 0.85, 2.05, 5.3, 0.4, "ENKRIPSI", 16, True, BLUE)
text(s, 0.85, 2.7, 5.3, 1.4,
     "1. Ambil nonce acak 12 byte\n"
     "2. Inisialisasi state dari kunci + nonce\n"
     "3. Untuk tiap byte plaintext:\n   Kᵢ = keystream(state, i, Cᵢ₋₁)\n   Cᵢ = (Pᵢ + Kᵢ) mod 256",
     14, False, INK)
text(s, 0.85, 5.45, 5.3, 0.6, "Hasil: nonce + ciphertext → base64url", 13, True, BLUE)
rect(s, 6.9, 1.8, 5.85, 4.6, fill=LIGHTGREEN, line=LINE, rounded=True)
text(s, 7.2, 2.05, 5.3, 0.4, "DEKRIPSI", 16, True, GREEN)
text(s, 7.2, 2.7, 5.3, 1.4,
     "1. Pisahkan 12 byte nonce\n"
     "2. Bangun state yang sama\n"
     "3. Untuk tiap byte ciphertext:\n   Kᵢ = keystream(state, i, Cᵢ₋₁)\n   Pᵢ = (Cᵢ − Kᵢ) mod 256",
     14, False, INK)
text(s, 7.2, 5.45, 5.3, 0.6, "Hasil: plaintext identik dengan semula", 13, True, GREEN)

# ---------------------------------------------------------------- 10. Web
s = new_slide()
header(s, "IMPLEMENTASI WEB", "Enkripsi localStorage", 10)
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

# ---------------------------------------------------------------- 11. GUI
s = new_slide()
header(s, "APLIKASI PYTHON", "GUI Tkinter Sederhana", 11)
rect(s, 1.1, 1.7, 11.1, 5.05, fill=WHITE, line=BLUE, rounded=True, radius=0.03)
rect(s, 1.1, 1.7, 11.1, 0.48, fill=INK, line=None)
text(s, 1.35, 1.82, 10.6, 0.3, "Jejak Sayap Cipher (JSC-1)", 13, True, WHITE)
text(s, 1.4, 2.38, 2.0, 0.3, "Kunci rahasia:", 12, False, MUTED)
rect(s, 3.4, 2.3, 8.4, 0.42, fill=BG, line=LINE, rounded=True)
text(s, 3.6, 2.38, 8.0, 0.3, "JejakSayap-Local-2026", 11.5, False, INK, font=MONO)
text(s, 1.4, 2.98, 4.5, 0.3, "Plaintext", 12, True, BLUE)
text(s, 7.1, 2.98, 4.5, 0.3, "Ciphertext (base64url)", 12, True, BLUE)
rect(s, 1.4, 3.32, 5.0, 1.75, fill=BG, line=LINE, rounded=True)
text(s, 1.6, 3.5, 4.6, 1.4, "AAAAAAAA\njejak sayap jejak sayap", 12.5, False, INK, font=MONO)
rect(s, 7.1, 3.32, 4.7, 1.75, fill=BG, line=LINE, rounded=True)
text(s, 7.3, 3.5, 4.3, 1.4, "LW_dPqMrMngn5ClQTeIVJ1nxcp0\n_KUGmaz-3Log-T3Ch-ssZWgushXt...", 10.5, False, INK, font=MONO)
labels = ["Enkripsi", "Dekripsi", "Tukar", "Salin", "File", "Bersihkan"]
for i, label in enumerate(labels):
    x = 1.4 + i * 1.78
    rect(s, x, 5.28, 1.62, 0.48, fill=LIGHTBLUE if i < 2 else BG, line=LINE, rounded=True)
    text(s, x + 0.05, 5.4, 1.52, 0.25, label, 10.5, i < 2, NAVY if i < 2 else MUTED, align=PP_ALIGN.CENTER)
text(s, 1.4, 6.03, 10.4, 0.35, "Status: Cipher unik = 59% · run terpanjang = 2 · plaintext kembali utuh", 11.5, False, GREEN)

# ---------------------------------------------------------------- 12. Hasil
s = new_slide()
header(s, "PENGUJIAN", "Hasil Self-Test", 12)
rows = [
    ("Metrik (40 × huruf A)", "Plaintext", "Ciphertext"),
    ("Barisan identik terpanjang", "40", "2"),
    ("Rasio karakter unik", "3%", "59%"),
]
table_shape = s.shapes.add_table(3, 3, Inches(0.55), Inches(1.7), Inches(7.0), Inches(2.0)).table
for c, w in enumerate([3.4, 1.8, 1.8]):
    table_shape.columns[c].width = Inches(w)
for r, row in enumerate(rows):
    for c, value in enumerate(row):
        cell = table_shape.cell(r, c)
        cell.text = value
        cell.fill.solid()
        cell.fill.fore_color.rgb = INK if r == 0 else (WHITE if r % 2 else BG)
        for p in cell.text_frame.paragraphs:
            p.alignment = PP_ALIGN.LEFT if c == 0 else PP_ALIGN.CENTER
            for run in p.runs:
                run.font.size = Pt(13)
                run.font.bold = r == 0
                run.font.name = FONT
                run.font.color.rgb = WHITE if r == 0 else INK
card(s, 7.9, 1.7, 4.85, 4.9, "Daftar PASS",
     "✓ Round-trip teks & emoji\n"
     "✓ Nonce berbeda → token berbeda\n"
     "✓ Ciphertext lebih beragam\n"
     "✓ Pengulangan karakter turun\n"
     "✓ Enkripsi/dekripsi file",
     accent=GREEN, fill=LIGHTGREEN, body_size=14)
rect(s, 0.55, 4.05, 7.0, 2.55, fill=WHITE, line=LINE, rounded=True)
text(s, 0.8, 4.3, 6.5, 2.0,
     "Kesimpulan uji:\n"
     "Seluruh pengujian berhasil. Ciphertext tidak lagi\n"
     "menampilkan pola huruf berulang seperti \"AAAA...\",\n"
     "dan plaintext dapat dikembalikan persis.",
     14, False, INK)

# ---------------------------------------------------------------- 13. Keamanan
s = new_slide()
header(s, "KEAMANAN", "Keterbatasan & Catatan", 13)
card(s, 0.55, 1.7, 5.9, 4.9, "Yang dicapai",
     "• Kerahasiaan data lokal dari penglihatan kasual\n"
     "• Tidak ada pola berulang yang terlihat\n"
     "• Proses sepenuhnya reversibel\n"
     "• Mudah dipelajari & dimodifikasi",
     accent=GREEN, fill=LIGHTGREEN, body_size=14)
card(s, 6.85, 1.7, 5.9, 4.9, "Yang perlu diingat",
     "• Ini algoritma edukatif, bukan standar industri\n"
     "• Kunci di browser tetap bisa dibaca pemilik perangkat\n"
     "• Bukan pengganti HTTPS / TLS\n"
     "• Produksi: AES-GCM + Argon2id + HTTPS",
     accent=RED, fill=LIGHTRED, body_size=14)

# ---------------------------------------------------------------- 14. Penutup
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
     "github.com/\nksatriaosha72-ship-it/\njejak-sayap\n\nCommit terbaru: 7c93953",
     accent=BLUE, fill=WHITE, title_size=14, body_size=12)
text(s, 0.9, 6.3, 11.5, 0.5, "Terima kasih — ada pertanyaan?", 20, True, RGBColor(0x7E, 0xA8, 0xE0))
text(s, 0.9, 6.95, 11.5, 0.25, "JSC-1 · Jejak Sayap Cipher v1", 10, False, RGBColor(0xA9, 0xC2, 0xE0))

prs.save(OUT)
print(f"Tersimpan: {OUT}")
print(f"Jumlah slide: {len(prs.slides)}")
