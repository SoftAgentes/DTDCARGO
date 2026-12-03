"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ShippingBoxLabel } from "@/app/portal/_components/ShippingBoxLabel";
import type { LabelPresentation } from "@/lib/shared/label-presentation";
import { ArrowIcon, CheckIcon, ChevronDownIcon } from "@/components/Icon";
import type { BoxLabel } from "@/lib/studio/prealertas/types";
import type { BrandContext } from "@/lib/shared/brand-context";
import { createDocumentClient,DocumentRequestError,type DocumentClient } from "@/components/document-import/document-client";

// Mismo punto de quiebre que lg: del encabezado.
const desktopQuery = "(min-width: 64rem)";

function subscribeDesktop(onChange: () => void) {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function isDesktop() {
  return window.matchMedia(desktopQuery).matches;
}

function isServerDesktop() {
  return false;
}

/**
 * Vista de etiquetas imprimibles de una compra (SDD-0057 · Slice B · V1).
 *
 * Piel del portal (paper/tinta), tokens `var(--*)`. Cada etiqueta = el code de la
 * compra + "Caja M/N" + nombre del cliente + QR escaneable. El botón "Imprimir
 * etiquetas" usa `window.print()`; el CSS `@media print` oculta todo menos la
 * grilla (`.labels-print-area`), que pasa a una cuadrícula sin sombras lista para
 * hoja A4.
 *
 * SDD-0153: el QR es REAL (`qrcode.react` → /verificar). Si la caja ya está
 * pre-declarada, el QR lleva su `DTD-B-NNNNNN` en `&b=` y la etiqueta lo muestra
 * legible — así el operario en Yiwu la escanea para recibir y estibar. Si no,
 * el QR solo confirma el Shipping Mark del cliente (fallback de la etiqueta vieja).
 */
export function LabelsClient(props:Parameters<typeof LabelsView>[0]){
  const key=props.documentWorkspace?props.documentWorkspace.id+":"+props.documentWorkspace.revision:props.code;
  return <LabelsView key={key} {...props}/>;
}
function LabelsView({
  code,
  markbox,
  supplierName,
  description,
  labels,
  brand,
  presentation,
  documentWorkspace,
  documentClient,
}: {
  code: string;
  markbox: string;
  clientName: string;
  supplierName: string | null;
  description: string;
  labels: BoxLabel[];
  /** SDD-0255 · marca con la que se pinta. Obligatoria: sin default silencioso. */
  brand: BrandContext;
  presentation?: LabelPresentation;
  documentWorkspace?:{id:string;revision:number};
  documentClient?:DocumentClient;
}) {
  const [copied, setCopied] = useState(false);
  const [transport]=useState(()=>documentClient??createDocumentClient());
  const [currentLabels,setCurrentLabels]=useState(labels);
  const [printing,setPrinting]=useState(false);
  const [printError,setPrintError]=useState(false);
  const [pdfError,setPdfError]=useState<string|null>(null);
  const [pdfSurface,setPdfSurface]=useState<"packing-list"|"labels"|null>(null);
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsId = useId();
  const actionsButton = useRef<HTMLButtonElement>(null);
  const pdfDisabled = printing || printError || !currentLabels.length;
  const desktop = useSyncExternalStore(subscribeDesktop, isDesktop, isServerDesktop);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  async function downloadPdf(surface:"packing-list"|"labels"){
    if(!documentWorkspace||printing||printError||!currentLabels.length)return;
    setPrinting(true);setPdfSurface(surface);setPdfError(null);
    try{
      const file=await transport.download(documentWorkspace.id,{format:"pdf",surface,expectedRevision:documentWorkspace.revision});
      if(!mounted.current)return;
      const url=URL.createObjectURL(file),link=document.createElement("a");link.href=url;link.download=`${surface==="labels"?"Etiquetas":"PackingList"}-${code.replace(/[^a-z0-9-]/gi,"_")}-Rev${documentWorkspace.revision}.pdf`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(error){if(!mounted.current)return;
      if(error instanceof DocumentRequestError&&error.status===409){setCurrentLabels([]);setPrintError(true);}
      else setPdfError(error instanceof DocumentRequestError&&error.code==="pdf_font_unavailable"?"El PDF no está disponible en este momento. Tus datos y etiquetas siguen guardados; puedes usar Imprimir o avisar a DTD.":"No pudimos descargar el PDF. Tus datos siguen aquí; intenta otra vez.");
    }finally{if(mounted.current){setPrinting(false);setPdfSurface(null);}}
  }
  async function printLabels(){
    if(printing)return;
    if(!documentWorkspace){window.print();return;}
    setPrinting(true);setPrintError(false);
    try{
      const result=await transport.get<{revision:number;labels:BoxLabel[]}>("labels",{workspaceId:documentWorkspace.id,expectedRevision:String(documentWorkspace.revision)});
      if(result.revision!==documentWorkspace.revision||!result.labels.length||result.labels.some(label=>!label.boxCode))throw new Error("Revision unavailable");
      setCurrentLabels(result.labels);requestAnimationFrame(()=>requestAnimationFrame(()=>window.print()));
    }catch{setCurrentLabels([]);setPrintError(true);}
    finally{setPrinting(false);}
  }

  async function copyCode() {
    try {
      await navigator.clipboard?.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard no disponible — no rompemos */
    }
  }

  const printAction = (
    <button
      key="print"
      type="button"
      onClick={printLabels}
      disabled={printing || printError}
      aria-busy={printing && !pdfSurface}
      className="btn btn-primary min-h-11"
    >
      {printing && !pdfSurface ? "Comprobando etiquetas…" : "Imprimir etiquetas"}
    </button>
  );
  const copyAction = (
    <button key="copy" type="button" onClick={copyCode} className="btn btn-ghost min-h-11 gap-2">
      {copied ? <CheckIcon size={15} /> : null}
      {copied ? "Copiado" : "Copiar código"}
    </button>
  );
  const moreAction = documentWorkspace && (
    <button
      key="more"
      ref={actionsButton}
      type="button"
      aria-expanded={actionsOpen}
      aria-controls={actionsId}
      className="btn btn-ghost min-h-11 gap-2"
      onClick={() => setActionsOpen(!actionsOpen)}
    >
      <ChevronDownIcon className={actionsOpen ? "rotate-180" : undefined} />
      Más acciones
    </button>
  );

  return (
    <div>
      {/* CSS de impresión: sólo la grilla de etiquetas sale en papel. */}
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          .labels-print-area, .labels-print-area * { visibility: visible !important; }
          .labels-print-area {
            position: absolute; left: 0; top: 0; width: 100%;
            display: grid !important;
            grid-template-columns: repeat(2, 1fr) !important;
            gap: 8mm !important; padding: 8mm !important;
          }
          .label-card { break-inside: avoid; box-shadow: none !important; }
          .no-print { display: none !important; }
        }
      `}</style>

      <div className="no-print">
        <Link
          href="/portal/compras"
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-grey-500 hover:text-ink"
        >
          <ArrowIcon size={14} className="rotate-180" /> Mis compras
        </Link>

        <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <span className="eyebrow">Etiquetas para el proveedor</span>
            <h1
              className="mt-3 text-[26px] sm:text-[32px] leading-none text-ink"
              style={{
                fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
                letterSpacing: "-0.01em",
              }}
            >
              {code}
            </h1>
            <p className="mt-3 text-[13.5px] text-grey-700 leading-[1.5] max-w-[58ch]">
              {description}
              {supplierName ? ` · ${supplierName}` : ""}
            </p>
          </div>
          <div
            className="flex min-w-0 flex-col gap-2"
            onKeyDown={(event) => {
              if (event.key !== "Escape" || !actionsOpen || !actionsButton.current) return;
              event.stopPropagation();
              setActionsOpen(false);
              actionsButton.current.focus();
            }}
          >
            <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:justify-end">
              {desktop ? [moreAction, copyAction, printAction] : [printAction, copyAction, moreAction]}
            </div>
            {documentWorkspace && (
              <div id={actionsId} hidden={!actionsOpen}>
                <div aria-busy={pdfSurface !== null} className="flex flex-col gap-2 rounded-xl border border-grey-200 bg-white p-2 lg:flex-row lg:flex-wrap lg:justify-end">
                  <button
                    type="button"
                    className="btn btn-ghost min-h-11"
                    disabled={pdfDisabled}
                    onClick={() => {
                      actionsButton.current?.focus();
                      void downloadPdf("packing-list");
                    }}
                  >
                    {pdfSurface === "packing-list" ? "Preparando documento PDF…" : "Descargar Packing List + Factura (PDF)"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost min-h-11"
                    disabled={pdfDisabled}
                    onClick={() => {
                      actionsButton.current?.focus();
                      void downloadPdf("labels");
                    }}
                  >
                    {pdfSurface === "labels" ? "Preparando etiquetas PDF…" : "Descargar etiquetas (PDF)"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div
          className="mt-5 rounded-[12px] border-l-[3px] px-4 py-3.5 text-[13px] text-grey-700 leading-[1.5]"
          style={{
            background: "var(--color-paper)",
            borderColor: "var(--color-ink)",
          }}
        >
          El proveedor pega <strong className="text-ink">una etiqueta en cada
          caja</strong> (en una cara visible). Todas llevan el mismo código de la
          compra; cambia sólo el número de caja. Así el almacén de Yiwu las asocia
          a tu cuenta.
        </div>
      </div>

      {pdfError&&!printError&&<p role="alert" className="no-print mt-6 rounded-xl border border-grey-200 bg-white p-6 text-base leading-relaxed">{pdfError}</p>}
      {printError&&<div role="alert" className="no-print mt-6 rounded-xl border border-grey-200 bg-white p-6 text-base leading-relaxed"><p>No pudimos validar esta revisión para descargar o imprimir. El documento o sus cajas cambiaron; consulta la versión compartida antes de continuar.</p><Link href={`/portal/compras/${encodeURIComponent(code)}/documento`} className="btn btn-primary mt-4">Abrir Packing List + Factura</Link></div>}
      <div className="labels-print-area mt-6 grid grid-cols-2 sm:grid-cols-3 gap-3">
        {currentLabels.map((l, i) => (
          <ShippingBoxLabel
            key={l.boxCode ?? `${l.code}-${l.boxN}-${i}`}
            label={l}
            markbox={markbox}
            brandName={brand.name}
            presentation={presentation}
          />
        ))}
      </div>
    </div>
  );
}
