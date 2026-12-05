#!/usr/bin/env python3
"""Write compacto-fresh-urls.txt from compacto.txt with comprar→alugar normalization."""
from __future__ import annotations

import re
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "compacto.txt"
OUT = ROOT / "compacto-fresh-urls.txt"
BASE = "https://www.compactoimoveis.com.br/alugar/Sao-Jose-do-Rio-Preto/Comercial/Salao"

PAGE_URLS = [
    BASE,
    f"{BASE}?pag=2",
    f"{BASE}?pag=3",
    f"{BASE}?pag=4",
    f"{BASE}?pag=5",
    f"{BASE}?pag=6",
    f"{BASE}?pag=7",
]


EXCLUDE_CODIGOS = {"640"}  # venda-only / inválido em Salao/x/{codigo}


def norm(url: str) -> str | None:
    u = url.strip().replace("/comprar/", "/alugar/")
    if "/alugar/" not in u or "/Comercial/Salao/" not in u:
        return None
    cod = re.search(r"/(\d+)$", u)
    if cod and cod.group(1) in EXCLUDE_CODIGOS:
        return None
    return u


def main() -> None:
    text = SRC.read_text(encoding="utf-8")
    pages: list[tuple[int, list[str]]] = []
    current_page = 0
    current_urls: list[str] = []

    for line in text.splitlines():
        m = re.match(r"^# Página (\d+)", line)
        if m:
            if current_page:
                pages.append((current_page, current_urls))
            current_page = int(m.group(1))
            current_urls = []
            continue
        if line.startswith("https://"):
            n = norm(line)
            if n:
                current_urls.append(n)
    if current_page:
        pages.append((current_page, current_urls))

    today = datetime.now(ZoneInfo("America/Sao_Paulo")).strftime("%d/%m/%Y")
    lines = [
        f"# Listagem: {BASE}",
        f"# Extraído em: {today}",
        "# Método paginação: WebFetch páginas 1–7 (?pag=N); site informa 152 imóveis",
        "# URLs: compacto.txt atualizado + normalização comprar→alugar; listagens WebFetch não expõem href/foto_",
        "",
    ]

    all_urls: set[str] = set()
    per_page_counts: list[int] = []

    for page_num, page_url in enumerate(PAGE_URLS, start=1):
        legacy = next((u for p, u in pages if p == page_num), [])
        page_unique = sorted(set(legacy))
        per_page_counts.append(len(page_unique))
        lines.append(f"# Página {page_num} — {page_url} ({len(page_unique)} imóveis)")
        for u in page_unique:
            lines.append(u)
            all_urls.add(u)
        lines.append("")

    lines.append(f"# Total único: {len(all_urls)} imóveis")
    OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {OUT} — {len(all_urls)} unique alugar Salao URLs")
    print("Per page:", per_page_counts)


if __name__ == "__main__":
    main()