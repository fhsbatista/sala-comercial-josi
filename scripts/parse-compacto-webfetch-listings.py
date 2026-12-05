#!/usr/bin/env python3
"""Parse Compacto WebFetch listing markdown into property cards."""
import re
import sys
from pathlib import Path


def parse_rent(text: str) -> int | None:
    m = re.search(r"R\$\s*([\d.]+),(\d{2})\s*L", text)
    if not m:
        return None
    return int(m.group(1).replace(".", ""))


def parse_cards(content: str) -> list[dict]:
    content = re.sub(r"\r\n", "\n", content)
    if "## Endereço" in content:
        content = content.split("## Endereço")[0]

    parts = re.split(r"(?=^## )", content, flags=re.M)
    cards: list[dict] = []

    for part in parts:
        part = part.strip()
        if not part.startswith("## "):
            continue
        title = part.split("\n", 1)[0][3:].strip()
        if title == "Endereço":
            continue
        bairro = None
        for line in part.split("\n"):
            if "São José do Rio Preto" in line and " - " in line:
                bairro = line.split(" - ")[0].strip()
                break
        rent = parse_rent(part)
        areas = [float(x.replace(",", ".")) for x in re.findall(r"(\d+(?:[.,]\d+)?)\s*m²", part)]
        cards.append({"title": title, "bairro": bairro, "rent": rent, "areas": areas})

    # leading cards without ## (price-first blocks)
    pre = content.split("\n## ", 1)[0]
    if "R$" in pre and "m²" in pre:
        rent = parse_rent(pre)
        areas = [float(x.replace(",", ".")) for x in re.findall(r"(\d+(?:[.,]\d+)?)\s*m²", pre)]
        if rent and areas:
            cards.insert(
                0,
                {
                    "title": "(sem título)",
                    "bairro": None,
                    "rent": rent,
                    "areas": areas,
                },
            )

    return cards


def main():
    for path in sys.argv[1:]:
        p = Path(path)
        cards = parse_cards(p.read_text(encoding="utf-8"))
        print(f"{p.name}: {len(cards)} cards")


if __name__ == "__main__":
    main()