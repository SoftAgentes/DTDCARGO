"""Verifica los PDF locales generados con el selector real en Orca."""
from pathlib import Path
import hashlib
import json
import re
import pymupdf

root = Path("output/pdf")
code_sha = "5ce5ba6c112a8b9ca9b7a2382f9a2fc2455ace98"  # Producto y fixture usados; el commit de evidencia va aparte.
results = []
for path in sorted(root.glob("revision-*.pdf")):
    document = pymupdf.open(path)
    text = "\n".join(page.get_text() for page in document)
    assert text.strip(), path
    assert "email@..." not in text and "+86 138... / WeChat" not in text, path
    labels = "etiquetas" in path.name
    for page in document:
        assert (page.rect.width < page.rect.height) if labels else (page.rect.width > page.rect.height), path
        for word in page.get_text("words"):
            assert 0 <= word[0] < word[2] <= page.rect.width + 1, (path, word)
            assert 0 <= word[1] < word[3] <= page.rect.height + 1, (path, word)
    if labels:
        assert "DEMO-BOX-1" in text and "27.694,98" not in text, path
    else:
        for expected in ["\u676f\u5b50", "\u76d6\u5b50", "RMB", "2.469,134", "0,2468", "12.323,50", "0012.30", "DTD-DEMO", "DEMO-0687"]:
            assert expected in text, (path, expected)
        if "vacio" not in path.name:
            assert "fixture-0687@example.invalid" in text and "DEMO-WX-0687" in text, path
        assert "DEMO-BOX-1" not in text, path
        expected_label = "PROVEEDOR" if "-es" in path.name else "SUPPLIER"
        assert expected_label in text, (path, expected_label)
    gaps = []
    if not labels:
        words = document[0].get_text("words")
        spans = [span for block in document[0].get_text("dict")["blocks"] if "lines" in block for line in block["lines"] for span in line["spans"]]
        assert not any("212.323,50" in span["text"] for span in spans), path
        price = next(w for w in words if w[4] == "12.323,50")
        quantity = max((w for w in words if w[4] == "2" and abs(w[1] - price[1]) < 2 and w[2] < price[0]), key=lambda w: w[2])
        gaps.append(price[0] - quantity[2])
        assert gaps[0] >= 4, (path, gaps)
        for reference in [price, next(w for w in words if w[4] == ("1.234.567,125" if "largo" in path.name else "1,2345"))]:
            numeric = sorted((w for w in words if abs(w[1] - reference[1]) < 2 and re.fullmatch(r"[0-9][0-9.,-]*", w[4])), key=lambda w: w[0])
            assert len(numeric) >= 3, (path, numeric)
            for left, right in zip(numeric, numeric[1:]):
                assert right[0] - left[2] >= 3, (path, left, right)

        if "largo" in path.name:
            assert any(w[4] == "1.234.567,125" for w in words), path
        else:
            assert "27.694,98" in text and "1,2345" in text, path
        if "vacio" in path.name:
            assert "fixture-0687@example.invalid" not in text and "DEMO-WX-0687" not in text, path
    path.with_suffix(".txt").write_text(text, encoding="utf-8")
    for index, page in enumerate(document):
        page.get_pixmap(matrix=pymupdf.Matrix(1.4, 1.4)).save(str(path.with_name(path.stem + f"-{index + 1}.png")))
    results.append({"file": str(path), "sha256": hashlib.sha256(path.read_bytes()).hexdigest(), "pages": len(document), "words": sum(len(p.get_text("words")) for p in document), "sizes": [[p.rect.width, p.rect.height] for p in document], "quantity_price_gap_pt": gaps})
assert len(results) >= 9, len(results)
(root / "manifest-revision.json").write_text(json.dumps({"code_sha": code_sha, "results": results}, indent=2), encoding="utf-8")
print(json.dumps(results, indent=2))
