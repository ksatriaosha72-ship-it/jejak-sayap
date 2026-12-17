#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
Aplikasi GUI sederhana untuk JSC-1 (Jejak Sayap Cipher).
Jalankan:
    python jejak_sayap_app.py

Membutuhkan Tkinter (sudah termasuk instalasi Python standar di Windows).
"""

import os
import secrets
import sys

if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

import tkinter as tk
from tkinter import filedialog, messagebox, scrolledtext, ttk

from jejak_sayap_cipher import (
    DEFAULT_KEY,
    KATA_ACAK,
    b64url_decode,
    b64url_encode,
    decrypt_bytes,
    decrypt_text,
    encrypt_bytes,
    encrypt_text,
    max_run,
    unique_ratio,
)


class Jsc1App:
    def __init__(self, root):
        self.root = root
        self.root.title("Jejak Sayap Cipher (JSC-1)")
        self.root.geometry("820x620")
        self.root.minsize(700, 520)

        main = ttk.Frame(root, padding=14)
        main.grid(row=0, column=0, sticky="nsew")
        root.columnconfigure(0, weight=1)
        root.rowconfigure(0, weight=1)
        main.columnconfigure(0, weight=1)
        main.rowconfigure(3, weight=1)
        main.rowconfigure(5, weight=1)

        ttk.Label(
            main,
            text="JSC-1 — Enkripsi Data Lokal",
            font=("Segoe UI", 16, "bold"),
        ).grid(row=0, column=0, columnspan=3, sticky="w", pady=(0, 2))
        ttk.Label(
            main,
            text="Nonce acak + state mixer + feedback ciphertext (dapat dibalik)",
            foreground="#5C564E",
        ).grid(row=1, column=0, columnspan=3, sticky="w", pady=(0, 10))

        ttk.Label(main, text="Kunci rahasia:").grid(row=2, column=0, sticky="w")
        self.key_var = tk.StringVar(value=DEFAULT_KEY)
        ttk.Entry(main, textvariable=self.key_var, width=60, show="").grid(
            row=2, column=1, columnspan=2, sticky="ew", pady=(0, 8)
        )

        ttk.Label(main, text="Plaintext:").grid(row=3, column=0, sticky="nw")
        self.plain = scrolledtext.ScrolledText(main, height=9, wrap=tk.WORD)
        self.plain.grid(row=3, column=1, columnspan=2, sticky="nsew", pady=(0, 8))

        ttk.Label(main, text="Ciphertext\n(base64url):").grid(row=5, column=0, sticky="nw")
        self.cipher = scrolledtext.ScrolledText(main, height=9, wrap=tk.WORD)
        self.cipher.grid(row=5, column=1, columnspan=2, sticky="nsew", pady=(0, 8))

        buttons = ttk.Frame(main)
        buttons.grid(row=6, column=0, columnspan=3, sticky="ew", pady=(4, 6))
        items = [
            ("Kata Acak", self.random_word),
            ("Enkripsi", self.encrypt),
            ("Dekripsi", self.decrypt),
            ("Tukar", self.swap),
            ("Salin Cipher", self.copy_cipher),
            ("Salin Plain", self.copy_plain),
            ("Bersihkan", self.clear),
            ("Enkripsi File", self.encrypt_file),
            ("Dekripsi File", self.decrypt_file),
        ]
        for index, (label, command) in enumerate(items):
            ttk.Button(buttons, text=label, command=command).grid(
                row=index // 3, column=index % 3, padx=3, pady=3, sticky="ew"
            )
            buttons.columnconfigure(index % 3, weight=1)

        self.status = ttk.Label(main, text="Siap.", foreground="#2C5282")
        self.status.grid(row=7, column=0, columnspan=3, sticky="w", pady=(2, 0))

    def key(self):
        return self.key_var.get().strip() or DEFAULT_KEY

    def set_status(self, message):
        self.status.configure(text=message)

    def random_word(self):
        """Ambil kata acak, enkripsi, lalu dekripsi untuk membuktikan hasilnya sama."""
        kata = secrets.choice(KATA_ACAK)
        try:
            token = encrypt_text(kata, self.key())
            hasil = decrypt_text(token, self.key())
        except Exception as exc:
            messagebox.showerror("Error", str(exc))
            return

        self.plain.delete("1.0", "end")
        self.plain.insert("1.0", kata)
        self.cipher.delete("1.0", "end")
        self.cipher.insert("1.0", token)
        status = "OK" if hasil == kata else "GAGAL"
        self.set_status(f"Kata acak: {kata} → enkripsi → dekripsi: {hasil} [{status}]")

    def encrypt(self):
        text = self.plain.get("1.0", "end-1c")
        if not text:
            messagebox.showwarning("Perhatian", "Masukkan teks terlebih dahulu.")
            return
        try:
            token = encrypt_text(text, self.key())
            self.cipher.delete("1.0", "end")
            self.cipher.insert("1.0", token)
            self.set_status(
                f"Terenkripsi. Plain unik={unique_ratio(text):.0%} | "
                f"Cipher unik={unique_ratio(token):.0%}, run terpanjang={max_run(token)}"
            )
        except Exception as exc:
            messagebox.showerror("Error", str(exc))

    def decrypt(self):
        token = self.cipher.get("1.0", "end-1c").strip()
        if not token:
            messagebox.showwarning("Perhatian", "Masukkan ciphertext terlebih dahulu.")
            return
        # Token hasil copy-paste sering membawa spasi/enter/tanda kutip/padding.
        token = token.strip('"').strip("'")
        token = "".join(token.split())
        token = token.rstrip("=")
        try:
            text = decrypt_text(token, self.key())
            self.plain.delete("1.0", "end")
            self.plain.insert("1.0", text)
            self.set_status(f"Didekripsi ({len(text)} karakter). Teks kembali ke bentuk semula.")
        except Exception as exc:
            messagebox.showerror("Error", f"Gagal dekripsi: {exc}")

    def swap(self):
        a = self.plain.get("1.0", "end-1c")
        b = self.cipher.get("1.0", "end-1c")
        self.plain.delete("1.0", "end")
        self.plain.insert("1.0", b)
        self.cipher.delete("1.0", "end")
        self.cipher.insert("1.0", a)
        self.set_status("Kolom plaintext dan ciphertext ditukar.")

    def copy_cipher(self):
        text = self.cipher.get("1.0", "end-1c")
        self.root.clipboard_clear()
        self.root.clipboard_append(text)
        self.set_status("Ciphertext disalin ke clipboard.")

    def copy_plain(self):
        text = self.plain.get("1.0", "end-1c")
        self.root.clipboard_clear()
        self.root.clipboard_append(text)
        self.set_status("Plaintext disalin ke clipboard.")

    def clear(self):
        self.plain.delete("1.0", "end")
        self.cipher.delete("1.0", "end")
        self.set_status("Kolom dibersihkan.")

    def encrypt_file(self):
        src = filedialog.askopenfilename(title="Pilih file plaintext")
        if not src:
            return
        dst = filedialog.asksaveasfilename(
            title="Simpan ciphertext", defaultextension=".jsc1"
        )
        if not dst:
            return
        try:
            with open(src, "rb") as handle:
                data = handle.read()
            token = b64url_encode(encrypt_bytes(data, self.key().encode("utf-8")))
            with open(dst, "w", encoding="ascii") as handle:
                handle.write(token)
            self.cipher.delete("1.0", "end")
            self.cipher.insert("1.0", token)
            self.set_status(f"File terenkripsi: {os.path.basename(dst)}")
        except Exception as exc:
            messagebox.showerror("Error", str(exc))

    def decrypt_file(self):
        src = filedialog.askopenfilename(title="Pilih file ciphertext")
        if not src:
            return
        dst = filedialog.asksaveasfilename(title="Simpan plaintext")
        if not dst:
            return
        try:
            with open(src, encoding="ascii") as handle:
                token = handle.read().strip()
            data = decrypt_bytes(b64url_decode(token), self.key().encode("utf-8"))
            with open(dst, "wb") as handle:
                handle.write(data)
            self.set_status(f"File didekripsi: {os.path.basename(dst)}")
        except Exception as exc:
            messagebox.showerror("Error", str(exc))


def main():
    root = tk.Tk()
    Jsc1App(root)
    root.mainloop()


if __name__ == "__main__":
    main()
