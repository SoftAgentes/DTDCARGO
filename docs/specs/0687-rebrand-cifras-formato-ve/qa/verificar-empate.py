"""Texto digital de PDF y previa del mismo objeto, sin cambiar el contrato DTO."""
from pathlib import Path
import argparse
import hashlib
import json
import pymupdf

parser = argparse.ArgumentParser()
parser.add_argument("--code-sha", required=True)
args = parser.parse_args()
results = []
for path in sorted(Path("output/pdf").glob("empate-*.pdf")):
    doc = pymupdf.open(path)
    assert len(doc) == 2 and all(p.rect.width > p.rect.height for p in doc), path
    expected = "10,08" if "10.076" in path.stem else "10,07"
    total = "20,16" if "10.076" in path.stem else "20,14"
    words = doc[0].get_text("words")
    row_amounts = [w for w in words if w[4] == expected]
    assert len(row_amounts) == 2, (path, row_amounts)
    assert any(w[4] == total for w in words), path
    assert abs(row_amounts[0][0] - row_amounts[1][0]) < 1, path
    assert "10,08" not in [w[4] for w in words] if "10.075" in path.stem else True, path
    preview = json.loads(path.with_name(path.stem + "-previa.json").read_text(encoding="utf-8-sig"))
    assert [row[5] for row in preview["rows"]] == ["RMB " + expected, "RMB " + expected], path
    assert "RMB " + total in preview["foot"], path
    text = "\n".join(p.get_text() for p in doc)
    assert "RMB" in text and "\u676f\u5b50" in text and "\u76d6\u5b50" in text, path
    path.with_suffix(".txt").write_text(text, encoding="utf-8")
    doc[0].get_pixmap(matrix=pymupdf.Matrix(1.4,1.4)).save(str(path.with_suffix(".png")))
    results.append({"file": str(path), "sha256": hashlib.sha256(path.read_bytes()).hexdigest(), "row_amounts": [w[4] for w in row_amounts], "footer_amount": total, "preview_amounts": [r[5] for r in preview["rows"]]})
assert len(results) == 12, len(results)
Path("output/pdf/manifest-empate.json").write_text(json.dumps({"code_sha": args.code_sha, "results": results}, indent=2), encoding="utf-8")
print("PASO: 12 PDF y sus previas digitales; filas, subfilas y pie reconciliados")
