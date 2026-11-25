import React from "react";
import { createRoot } from "react-dom/client";
import { ProviderShareClient } from "@/app/p/[token]/ProviderShareClient";
import { DTD_BRAND } from "@/lib/shared/brand-context";
import { fields, rows, sharedRows, roundingRows } from "./packing-fixture";
import "@/app/globals.css";
const query = new URLSearchParams(location.search);
if (query.has("fresh")) localStorage.clear();
const fixtureRows = query.has("rounding") ? roundingRows(query.get("rounding")!, query.has("same")) : query.has("long") ? sharedRows.map((row, index) => index === 0 ? { ...row, unit: "1234567.125" } : row) : query.has("shared") ? sharedRows : rows;
const request: typeof fetch = async () => { throw new Error("Sin servicios en este fixture"); };
window.fetch = request;
// Ejecuta el selector real; Orca bloquea el dialogo nativo y luego guarda su PDF.
createRoot(document.getElementById("root")!).render(<>
  <ProviderShareClient token="fixture-0687-local" code="DEMO-0687" markbox="DTD-DEMO" supplierName={fields.company} supplierWechat={null} brand={DTD_BRAND} request={request}
    prefill={{ ...fields, ...(query.has("empty-contact") ? { email: "", wechat: "" } : {}), lang: query.get("lang") === "es" ? "es" : "en", rows: fixtureRows }}
    labels={[{ code: "DEMO-0687", boxN: 1, totalBoxes: 2, boxCode: "DEMO-BOX-1" }, { code: "DEMO-0687", boxN: 2, totalBoxes: 2, boxCode: "DEMO-BOX-2" }]} />
</>);
