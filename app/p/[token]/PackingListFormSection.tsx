"use client";

import { parseNumero } from "@/lib/shared/cifras";
import { packingNumber } from "@/lib/shared/packing-cifras";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CheckIcon, CloseIcon, DownloadIcon } from "@/components/Icon";
import { useRouter } from "next/navigation";
import { PackingListDocumentPreview } from "./PackingListDocumentPreview";
import { PackingListGuidedForm, providerText, type ProviderLocale, type GuidedFields, type GuidedFieldOrigin } from "./PackingListGuidedForm";
import { printMarkbox } from "@/lib/shared/markbox-chain";
import { printDocument } from "@/lib/shared/print-document";
import { CONTACT } from "@/lib/design-tokens";
import {
  PACKING_LIST_CURRENCIES,
  computeTotals,
  type PackingListCurrency,
  type PackingListRowInput,
} from "@/lib/studio/prealertas/packlist-form";
import {
  packlistDraftKey,
  packlistHistoryKey,
  pushHistory,
  sanitizePacklistDraft,
  type PacklistHistEntry,
} from "@/lib/studio/prealertas/packlist-draft";

// Pantalla/UI: Latin → Archivo (marca); CJK → Noto Sans SC. La versión
// imprimible cambia únicamente sus nodos zh-CN a --f-cn-document en @media print.
const BRAND_CJK = "var(--font-archivo), var(--font-noto-sc)";
// Mono + CJK: dígitos/códigos en mono tabular, hanzi en Noto SC.
const MONO_CJK =
  "var(--font-jetbrains-mono), var(--font-noto-sc), ui-monospace, monospace";

// ── i18n: ZH SIEMPRE visible; la columna latina togglea ES/EN. Default es. ──
type Lang = "es" | "en";

/** Hoy local (YYYY-MM-DD) para el <input type="date"> por default. */
function isoToday(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** Fecha en formato chino 年/月/日 (portado de packlist.js · renderDateCN). */
function renderDateCN(iso: string): string {
  if (!iso) return "";
  const p = iso.split("-");
  if (p.length !== 3) return "";
  return `${+p[0]}年${+p[1]}月${+p[2]}日`;
}

// ── Reglas de ingreso a bodega (método nuevo, SIN grupo WeChat) · trilingüe.
// rule.contact → renderiza la línea de contacto (吴小姐 · tel · WeChat). ──
export const WAREHOUSE_RULES: {
  zh: string;
  es: string;
  en: string;
  contact?: boolean;
}[] = [
  {
    zh: "每个箱子写客户唛头；缺唛头会延误出口。",
    es: "Marca cada caja con el Shipping Mark del cliente. Sin él, esto generará retraso en la exportación.",
    en: "Mark every carton with the client's Shipping Mark. Without it, the export will be delayed.",
  },
  {
    zh: "发货前填写本单，随货发送，或在你的 DTD 链接上传。",
    es: "Llena este documento antes de enviar y mándalo con la carga, o súbelo en tu link de DTD.",
    en: "Fill this document before shipping and send it with the cargo, or upload it on your DTD link.",
  },
  {
    zh: "在线填写或上传 Excel，任选一种。仅在 DTD 要求时提供其他原始单据。",
    es: "Completa el formulario o sube el Excel: elige una opción. Adjunta otros documentos originales solo si DTD te los solicita.",
    en: "Complete the form or upload Excel: choose one option. Attach other original documents only if DTD requests them.",
  },
  {
    zh: '品牌货请如实填写品牌名；否则填"无"。',
    es: 'Si la mercancía es de marca, declara la marca real; si no, escribe "无 / ninguna". Ocultar la marca es riesgo en aduana a cargo del proveedor.',
    en: 'If the goods are branded, declare the real brand; otherwise write "无 / none". Hiding the brand is a customs risk borne by the supplier.',
  },
  {
    zh: "卸货由供应商安排并承担费用。",
    es: "La descarga la organiza y paga el proveedor (si la hace nuestra bodega, se cobra por volumen/peso).",
    en: "Unloading is arranged and paid by the supplier (if our warehouse does it, it's charged by volume/weight).",
  },
  {
    zh: "违禁品、危险品禁止入仓。",
    es: "Prohibido enviar mercancía peligrosa o restringida.",
    en: "Hazardous or restricted goods are prohibited.",
  },
  {
    zh: "中国联系人（如有疑问）：",
    es: "Contacto en China (dudas):",
    en: "Contact in China (questions):",
    contact: true,
  },
];

function emptyRow(): PackingListRowInput {
  return {
    brand: "",
    code: "",
    zh: "",
    es: "",
    hs: "",
    carton: "",
    ctns: "",
    perctn: "",
    unit: "",
    wkg: "",
    cbm: "",
  };
}

// Formateadores (solo display de los computados + totales en vivo).
const fmtInt = (n: number) => packingNumber(n, 3);
const fmtMoney = (n: number) => packingNumber(n, 2, 2);
const fmtW = (n: number) => packingNumber(n, 3, 2);
const fmtCbm = (n: number) => packingNumber(n, 4);

/** Marca de tiempo corta para el estado de autoguardado / historial. */
function fmtTs(ts: number): string {
  return new Date(ts).toLocaleString("es-VE", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type SubmitState =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "ok"; folio: string | null; versionNo: number; labelsNeedReview?: boolean }
  | { kind: "error"; message: string; reason?: "numeric" | "validation" | "throttled" | "unconfirmed" | "network" };

type FieldErrors = Partial<Record<"contacto" | "rows" | "tooMany", string>>;

// ── Borrador persistido en localStorage (POR TOKEN, no global) ──────────
type Draft = {
  folio: string;
  company: string;
  email: string;
  wechat: string;
  address: string;
  city: string;
  mark: string;
  docDate: string;
  currency: PackingListCurrency;
  note: string;
  lang: Lang;
  rows: PackingListRowInput[];
};

type HistEntry = PacklistHistEntry;

/**
 * SDD-0097 (extiende SDD-0096) · Editor del packing list/factura v4.4 que el
 * proveedor llena y ENVÍA desde /p/{token}. Documento completo (identidad de la
 * bodega CN + SUPPLIER/CLIENT con todos los campos + tabla de mercancía +
 * totales en vivo) con autoguardado + historial en localStorage POR TOKEN y
 * trilingüe EN/ES/ZH (ZH siempre visible, la columna latina togglea ES/EN).
 *
 * Estilo del sitio público (Archivo + var(--color-*)), no los tokens del Norte.
 * Los computados por fila + totales se derivan con `computeTotals` (misma fuente
 * que el route POST, que re-suma de forma autoritativa). Los campos nuevos
 * (dirección/ciudad del proveedor, fecha, folio, datos del cliente) enriquecen
 * el DOCUMENTO + el borrador local; el SUBMIT mantiene su payload de SDD-0096.
 */
export function PackingListFormSection({
  token,
  supplierName,
  supplierWechat,
  prefill,
  markbox,
  code,
  locale = "zh",
  request = fetch,
  attachments,
  attachmentsSummary,
  delivery,
  onPrintLabels = () => printDocument("labels"),
  excelHref = `/p/${token}/packlist`,
}: {
  token: string;
  supplierName?: string | null;
  supplierWechat?: string | null;
  /**
   * SDD-0473 · Documento que el CLIENTE ya cargó, para que el proveedor no
   * transcriba lo que ya está. Se aplica sólo si este dispositivo no tiene un
   * borrador propio: el trabajo en curso del proveedor nunca se pisa.
   */
  prefill?: Partial<Draft> | null;
  markbox?: string | null;
  code?: string;
  locale?: ProviderLocale;
  request?: typeof fetch;
  attachments?: ReactNode;
  attachmentsSummary?: ReactNode;
  delivery?: ReactNode;
  onPrintLabels?: () => void;
  excelHref?: string;
}) {
  const router = useRouter();
  const [documentOpen, setDocumentOpen] = useState(false);
  const cn = CONTACT.cn;

  const [lang, setLang] = useState<Lang>("es");
  const uiText = useCallback((zh: string, es: string, en: string) => providerText(locale, zh, es, en), [locale]);

  // Header / folio + SUPPLIER.
  const [folio, setFolio] = useState("");
  const [company, setCompany] = useState(supplierName ?? "");
  const [email, setEmail] = useState("");
  const [wechat, setWechat] = useState(supplierWechat ?? "");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [draftRestored, setDraftRestored] = useState(false);
  const [rowsRevision, setRowsRevision] = useState(0);
  const [fieldOrigins, setFieldOrigins] = useState<Partial<Record<keyof GuidedFields, GuidedFieldOrigin>>>(() => ({ company: supplierName ? "prefilled" : undefined, wechat: supplierWechat ? "prefilled" : undefined }));

  // CLIENT — el 唛头 (mark) viene prefilled de la orden.
  const mark = markbox ?? "";
  const [docDate, setDocDate] = useState(isoToday());

  const [currency, setCurrency] = useState<PackingListCurrency>("USD");
  const [note, setNote] = useState("");
  const [rows, setRows] = useState<PackingListRowInput[]>(() => [
    emptyRow(),
  ]);

  const [submit, setSubmit] = useState<SubmitState>({ kind: "idle" });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  // Caja Padre (SDD-0097): líderes con su grupo EXPANDIDO. Default colapsado;
  // al agregar un hijo expandimos su líder para que el proveedor lo vea.
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set());

  // Autoguardado / historial. `tone`: "steady" para el autoguardado pasivo
  // (gris, no llama la atención); "pulse" (azul de acción) SOLO para acciones manuales
  // ("Versión guardada / restaurada").
  const [saveStatus, setSaveStatus] = useState<{
    text: string;
    tone: "steady" | "pulse";
    kind?: "saved" | "error" | "restored";
    timestamp?: number;
  }>({ text: "", tone: "steady" });
  /**
   * SDD-0308 · El documento a pantalla completa.
   *
   * El proveedor llena esto desde una PC y la tabla tiene once columnas. Aun con
   * el ensanchado a 1320px, en un monitor grande sobra pantalla que el documento
   * no estaba usando.
   *
   * ⚠️ **Es un botón, no "clic adentro".** Esto es un FORMULARIO: el proveedor
   * hace clic en las celdas para escribir. Si el clic dentro del documento
   * disparara la expansión, cada intento de llenar una celda cambiaría el
   * tamaño de la pantalla debajo del cursor.
   *
   * Se intenta primero la **Fullscreen API nativa**, que es la que de verdad
   * usa todo el monitor (sin barra del navegador). Si el navegador la rechaza
   * —pasa en iframes sin `allow="fullscreen"` y en iOS Safari, que no la
   * implementa para elementos— se queda el modo `.pl-max`, que ocupa toda la
   * ventana con CSS. **El botón funciona en los dos casos**: nunca queda muerto.
   */
  const docRef = useRef<HTMLElement>(null);
  const [maximizado, setMaximizado] = useState(false);

  const alternarMaximizado = useCallback(() => {
    const el = docRef.current;
    if (!el) return;

    if (!maximizado) {
      setMaximizado(true);
      // `catch` obligatorio: `requestFullscreen` RECHAZA la promesa cuando el
      // navegador lo bloquea, y sin capturarla queda un unhandled rejection en
      // consola. El fallback CSS ya está aplicado, así que no hay nada que
      // hacer con el error.
      el.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {});
    } else {
      setMaximizado(false);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
  }, [maximizado]);

  // Salir con Escape. En fullscreen nativo el navegador ya lo maneja y avisa por
  // `fullscreenchange`; esto cubre el modo CSS, donde Escape no hace nada solo.
  useEffect(() => {
    if (!maximizado) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.fullscreenElement) setMaximizado(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [maximizado]);

  // El usuario puede salir del fullscreen nativo por fuera del botón (Escape,
  // F11, el gesto del sistema). Sin escuchar esto, el estado se quedaría en
  // `true` y el documento seguiría con la clase `.pl-max` sobre la página.
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) setMaximizado(false);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const [standardRemove, setStandardRemove] = useState<number | null>(null);
  const standardReturnFocus = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (standardRemove !== null) docRef.current?.querySelector<HTMLButtonElement>("[data-standard-confirm]")?.focus();
  }, [standardRemove]);
  const [history, setHistory] = useState<HistEntry[]>([]);
  const [copiedWh, setCopiedWh] = useState(false);
  // Bandera: ya restauramos (o decidimos no restaurar) el borrador. Antes de
  // esto NO autoguardamos para no pisar lo guardado con los defaults iniciales.
  const hydrated = useRef(false);

  // Snapshot serializable del estado actual (para localStorage + historial).
  const draft = useMemo<Draft>(
    () => ({
      folio,
      company,
      email,
      wechat,
      address,
      city,
      mark,
      docDate,
      currency,
      note,
      lang,
      rows,
    }),
    [
      folio,
      company,
      email,
      wechat,
      address,
      city,
      mark,
      docDate,
      currency,
      note,
      lang,
      rows,
    ],
  );

  const applyDraft = useCallback((d: Partial<Draft>) => {
    setRowsRevision(value => value + 1);
    setDraftRestored(true);
    setFieldOrigins(previous => ({ ...previous, ...(typeof d.company === "string" ? { company: "draft" as const } : {}), ...(typeof d.wechat === "string" ? { wechat: "draft" as const } : {}) }));
    if (typeof d.folio === "string") setFolio(d.folio);
    if (typeof d.company === "string") setCompany(d.company);
    if (typeof d.email === "string") setEmail(d.email);
    if (typeof d.wechat === "string") setWechat(d.wechat);
    if (typeof d.address === "string") setAddress(d.address);
    if (typeof d.city === "string") setCity(d.city);
    if (typeof d.docDate === "string") setDocDate(d.docDate);
    if (d.currency === "USD" || d.currency === "RMB" || d.currency === "EUR")
      setCurrency(d.currency);
    if (typeof d.note === "string") setNote(d.note);
    if (d.lang === "es" || d.lang === "en") setLang(d.lang);
    if (Array.isArray(d.rows) && d.rows.length > 0) setRows(d.rows);
  }, []);

  // ── Montaje: restaurar el borrador de ESTE token (precede al prefill) ──
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      let restaurado = false;
      try {
        const raw = localStorage.getItem(packlistDraftKey(token));
        if (raw) {
          const clean = sanitizePacklistDraft(raw);
          localStorage.setItem(packlistDraftKey(token), clean);
          applyDraft(JSON.parse(clean) as Partial<Draft>);
          restaurado = true;
        }
        const h = localStorage.getItem(packlistHistoryKey(token));
        if (h) {
          const clean = (JSON.parse(h) as HistEntry[]).flatMap(entry => {
            try { return [{ ...entry, data: sanitizePacklistDraft(entry.data) }]; } catch { return []; }
          });
          localStorage.setItem(packlistHistoryKey(token), JSON.stringify(clean));
          setHistory(clean);
        }
      } catch {
        /* localStorage no disponible / corrupto → seguimos con el prefill */
      }
      // El documento del cliente llena el formulario SÓLO si el proveedor no
      // tiene trabajo propio en este dispositivo. Su borrador manda siempre.
      if (!restaurado && prefill) applyDraft(prefill);
      hydrated.current = true;
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // ── Autosave debounced (al editar) + cada ~8s ──────────────────────────
  const persist = useCallback(() => {
    try {
      localStorage.setItem(packlistDraftKey(token), JSON.stringify(draft));
      setSaveStatus({
        text: `${uiText("草稿已保存在此设备", "Borrador guardado en este dispositivo", "Draft saved on this device")} · ${fmtTs(Date.now())}`,
        tone: "steady", kind: "saved", timestamp: Date.now(),
      });
      return true;
    } catch {
      setSaveStatus({ text: uiText("无法在此设备保存草稿。请保持页面打开。", "No se pudo guardar el borrador en este navegador. Mantén esta página abierta.", "Could not save the draft in this browser. Keep this page open."), tone: "steady", kind: "error" });
      return false;
    }
  }, [token, draft, uiText]);

  useEffect(() => {
    if (!hydrated.current) return;
    const id = window.setTimeout(persist, 600); // debounce al editar
    return () => window.clearTimeout(id);
  }, [persist]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (hydrated.current) persist();
    }, 8000);
    return () => window.clearInterval(id);
  }, [persist]);

  // ── Historial (snapshots, cap 12) ──────────────────────────────────────
  const snapshot = useCallback(
    (label: string) => {
      try {
        const data = JSON.stringify(draft);
        setHistory((prev) => {
          const next = pushHistory(prev, { t: Date.now(), label, data });
          if (next === prev) return prev; // sin cambios → no toca localStorage
          try {
            localStorage.setItem(packlistHistoryKey(token), JSON.stringify(next));
          } catch {
            /* sin persistencia → al menos queda en memoria de la sesión */
          }
          return next;
        });
      } catch {
        /* serialización imposible (raro) → ignorar */
      }
    },
    [draft, token],
  );

  function saveVersion() {
    if (!persist()) return;
    snapshot(tr(lang, "manual", "manual"));
    setSaveStatus({
      text: `${uiText("草稿已保存在此设备", "Borrador guardado en este dispositivo", "Draft saved on this device")} · ${fmtTs(Date.now())}`,
      tone: "pulse", kind: "saved", timestamp: Date.now(),
    });
  }

  function restore(entry: HistEntry) {
    try {
      const parsed = JSON.parse(entry.data) as Partial<Draft>;
      // Reversible: guardamos el estado ACTUAL antes de pisarlo, así Restaurar
      // tiene vuelta atrás (otra entrada en el historial).
      snapshot(tr(lang, "antes de restaurar", "before restore") + " / 恢复前");
      applyDraft(parsed);
      setSaveStatus({
        text: uiText("已恢复草稿版本", "Versión del borrador restaurada", "Draft version restored"),
        tone: "pulse", kind: "restored",
      });
    } catch {
      /* entrada corrupta → no hacemos nada */
    }
  }

  // Totales — fuente única `computeTotals` (descarta filas vacías y re-suma).
  const { totals } = useMemo(() => computeTotals(rows), [rows]);
  // N.º de caja automático (Caja Padre): rango por fila, index-aligned con `rows`.
  const cartons = useMemo(() => cartonRanges(rows), [rows]);

  function setRow(i: number, field: keyof PackingListRowInput, value: string) {
    setRows((prev) => {
      const next = prev.slice();
      next[i] = { ...next[i], [field]: value };
      return next;
    });
  }
  function addRows(n: number) {
    setRows((prev) => [...prev, ...Array.from({ length: n }, emptyRow)]);
  }
  function removeRow(i: number) {
    setRows((prev) => (prev.length <= 1 ? [emptyRow()] : prev.filter((_, k) => k !== i)));
    // Reindexar el estado de colapso: las filas > i se corren una posición.
    setExpanded((prev) => shiftExpanded(prev, i, -1));
  }

  /** Agrega un ítem en la MISMA caja que `i` (sub-ítem `same`) justo después suyo. */
  function addChild(i: number) {
    const lead = leadOf(rows, i);
    // El hijo se inserta en i+1 → las filas > i se corren +1 (incluido el líder
    // solo si i<lead, lo que no ocurre acá: i siempre ≥ lead).
    setExpanded((prev) => {
      const shifted = shiftExpanded(prev, i + 1, +1);
      shifted.add(lead);
      return shifted;
    });
    setRows((prev) => {
      const next = prev.slice();
      next.splice(i + 1, 0, { ...emptyRow(), same: true, qtyDirect: "" });
      return next;
    });
  }

  /** Colapsa/expande el grupo cuyo líder es `lead`. */
  function toggleGroup(lead: number) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(lead)) next.delete(lead);
      else next.add(lead);
      return next;
    });
  }

  // ── Footer de bodega: texto canónico desde CONTACT.cn ──────────────────
  const whText = [
    `${cn.companyCjk} (DTD)`,
    `仓库地址: ${cn.addressCjk.replace(/\s+/g, "")}`,
    `仓库电话: ${cn.contactPersonCjk} ${cn.phoneCjk}`,
    `电话: ${cn.phoneLandline} · ${cn.phone}`,
    `收货时间: ${cn.hoursCjk}`,
    `邮箱: ${cn.warehouseEmail}`,
  ].join("\n");

  async function copyWarehouse() {
    try {
      await navigator.clipboard.writeText(whText);
      setCopiedWh(true);
      setTimeout(() => setCopiedWh(false), 1800);
    } catch {
      /* clipboard no disponible — el texto está visible para copiar a mano */
    }
  }

  async function handleSubmit() {
    setFieldErrors({});
    const invalidNumber = rows.some(row => (["ctns", "perctn", "qtyDirect", "unit", "wkg", "cbm"] as const).some(key => {
      const value = row[key];
      if (value == null || value === "") return false;
      return typeof value === "number" ? !Number.isFinite(value) : !parseNumero(value, "medida", { decimales: 20 }).ok;
    }));
    if (invalidNumber) {
      const message = uiText("\u8bf7\u68c0\u67e5\u6570\u5b57\uff1a\u53ea\u4f7f\u7528\u4e00\u4e2a\u5c0f\u6570\u70b9\u6216\u9017\u53f7\u3002", "Revisa las cifras: usa un solo punto o una sola coma decimal.", "Check numbers: use a single decimal point or comma.");
      setFieldErrors({ rows: message });
      setSubmit({ kind: "error", message, reason: "numeric" });
      return;
    }
    setSubmit({ kind: "sending" });
    try {
      const res = await request(`/p/${token}/packlist`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          // Payload del submit (SDD-0096) + dirección/ciudad del proveedor que
          // ahora SÍ se persisten server-side (SDD-0097, migr 0148). Los datos
          // del cliente y el folio siguen en el documento + borrador local.
          supplierCompany: company,
          supplierContact: "",
          supplierEmail: email,
          supplierWechat: wechat,
          supplierPhone: "",
          supplierAddress: address,
          supplierCity: city,
          currency,
          docDate,
          supplierNote: note,
          rows,
          empresa_web: "", // honeypot — vacío para humanos.
        }),
      });

      let data: {
        ok?: boolean;
        folio?: string | null;
        versionNo?: number;
        labelsNeedReview?: boolean;
        error?: string;
        fieldErrors?: FieldErrors;
      } = {};
      try {
        data = await res.json();
      } catch {
        /* sin JSON (raro) → cae al mensaje genérico abajo */
      }

      if (res.ok && data.ok) {
        // The fixture injects its own transport; no production router refresh there.
        if (request === fetch) router.refresh();
        setSubmit({
          kind: "ok",
          folio: data.folio ?? null,
          versionNo: data.versionNo ?? 1,
          labelsNeedReview: data.labelsNeedReview,
        });
        return;
      }

      if (res.status === 400 && data.fieldErrors) {
        setFieldErrors({
          ...(data.fieldErrors.contacto ? { contacto: uiText("请填写微信、电话或邮箱。", "Deja un contacto: WeChat, teléfono o email.", "Leave a contact: WeChat, phone or email.") } : {}),
          ...(data.fieldErrors.rows ? { rows: uiText("请至少填写一个产品名称。", "Agrega al menos un producto con su nombre.", "Add at least one product with its name.") } : {}),
          ...(data.fieldErrors.tooMany ? { tooMany: uiText("最多可以填写 500 个产品。", "Puedes incluir hasta 500 productos.", "You can include up to 500 products.") } : {}),
        });
        setSubmit({
          kind: "error",
          reason: "validation",
          message: uiText("请检查标出的资料，再次提交。", "Revisa los datos señalados y vuelve a enviar.", "Review the highlighted details and send again."),
        });
        return;
      }

      setSubmit({
        kind: "error",
        reason: res.status === 429 ? "throttled" : "unconfirmed",
        message: res.status === 429 ? uiText("提交次数过多，请稍后重试。", "Se hicieron demasiados envíos. Intenta más tarde.", "Too many submissions. Try again later.") : uiText("未能确认文件提交成功。资料仍在此处，请稍后重试或联系 DTD。", "No pudimos confirmar el envío. Conservamos tus datos; intenta más tarde o contacta a DTD.", "We could not confirm submission. Your entries are preserved; try later or contact DTD."),
      });
    } catch {
      setSubmit({
        kind: "error",
        reason: "network",
        message: uiText("连接中断，无法确认文件是否收到。资料仍在此处，请先与 DTD 确认再提交。", "Se interrumpió la conexión y no pudimos confirmar la recepción. Conservamos tus datos; confirma con DTD antes de reenviar.", "The connection was interrupted and receipt could not be confirmed. Your entries are preserved; check with DTD before resending."),
      });
    }
  }

  const displayErrors = useMemo<FieldErrors>(() => ({
    ...(fieldErrors.contacto ? { contacto: uiText("请填写微信、电话或邮箱。", "Deja un contacto: WeChat, teléfono o email.", "Leave a contact: WeChat, phone or email.") } : {}),
    ...(fieldErrors.rows ? { rows: submit.kind === "error" && submit.reason === "numeric" ? submit.message : uiText("请至少填写一个产品名称。", "Agrega al menos un producto con su nombre.", "Add at least one product with its name.") } : {}),
    ...(fieldErrors.tooMany ? { tooMany: uiText("最多可以填写 500 个产品。", "Puedes incluir hasta 500 productos.", "You can include up to 500 products.") } : {}),
  }), [fieldErrors, uiText, submit]);
  const displaySubmit = submit.kind !== "error" ? submit : { ...submit, message:
    submit.reason === "numeric" ? submit.message :
    submit.reason === "validation" ? uiText("请检查标出的资料，再次提交。", "Revisa los datos señalados y vuelve a enviar.", "Review the highlighted details and send again.") :
    submit.reason === "throttled" ? uiText("提交次数过多，请稍后重试。", "Se hicieron demasiados envíos. Intenta más tarde.", "Too many submissions. Try again later.") :
    submit.reason === "network" ? uiText("连接中断，无法确认文件是否收到。资料仍在此处，请先与 DTD 确认再提交。", "Se interrumpió la conexión y no pudimos confirmar la recepción. Conservamos tus datos; confirma con DTD antes de reenviar.", "The connection was interrupted and receipt could not be confirmed. Your entries are preserved; check with DTD before resending.") :
    uiText("未能确认文件提交成功。资料仍在此处，请稍后重试或联系 DTD。", "No pudimos confirmar el envío. Conservamos tus datos; intenta más tarde o contacta a DTD.", "We could not confirm submission. Your entries are preserved; try later or contact DTD."),
  };
  const sending = submit.kind === "sending";
  const fieldSetters = { company: setCompany, email: setEmail, wechat: setWechat, address: setAddress, city: setCity, folio: setFolio, docDate: setDocDate, currency: setCurrency, note: setNote, lang: setLang };
  function updateField<K extends keyof GuidedFields>(key: K, value: GuidedFields[K]) {
    if (key === "company" || key === "wechat") setFieldOrigins(previous => ({ ...previous, [key]: "edited" }));
    (fieldSetters[key] as (value: GuidedFields[K]) => void)(value);
  }
  function removeGroup(index: number) {
    setRows(previous => {
      let end = index + 1;
      while (end < previous.length && previous[end].same) end++;
      const next = [...previous.slice(0, index), ...previous.slice(end)];
      return next.length ? next : [emptyRow()];
    });
    setExpanded(new Set());
  }

  const standardDocument = (
    <fieldset disabled={sending} className="min-w-0">
    <section
      ref={docRef}
      className={`pl-doc mt-3 bg-white border border-grey-200 rounded-[16px] p-6 sm:p-7${
        maximizado ? " pl-max" : ""
      }`}
      style={{ fontFamily: BRAND_CJK }}
    >
      {standardRemove !== null && <div className="no-print mb-4 rounded-lg border border-grey-300 p-4" role="region" aria-label={uiText("删除箱组", "Eliminar grupo", "Remove group")}>
        <p>{uiText("删除基础产品将删除整个箱组及其所有产品。", "Al quitar el producto base se elimina todo el grupo y sus productos.", "Removing the base product removes the entire group and its products.")}</p>
        <button type="button" data-standard-confirm className="btn btn-ghost" onClick={() => { removeGroup(standardRemove); setRowsRevision(v => v + 1); setStandardRemove(null); window.requestAnimationFrame(() => docRef.current?.querySelector<HTMLInputElement>(".c-product input")?.focus()); }}>{uiText("确认删除", "Eliminar grupo completo", "Remove entire group")}</button>
        <button type="button" className="btn btn-ghost" onClick={() => { setStandardRemove(null); standardReturnFocus.current?.focus(); }}>{uiText("取消", "Cancelar", "Cancel")}</button>
      </div>}
      <div className="no-print mb-4"><button type="button" className="btn btn-ghost" aria-pressed={maximizado} onClick={alternarMaximizado}>{maximizado ? uiText("退出全屏", "Salir de pantalla completa", "Exit full screen") : uiText("全屏", "Pantalla completa", "Full screen")}</button></div>
      <div className="no-print mb-4 grid gap-3 sm:grid-cols-2">
        <label className="grid gap-2 text-sm font-semibold"><span>{uiText("币种", "Moneda", "Currency")}</span><select className="min-h-12 rounded-lg border border-grey-300 bg-white px-3 text-base text-ink" value={currency} onChange={e => setCurrency(e.target.value as PackingListCurrency)}>{PACKING_LIST_CURRENCIES.map(value => <option key={value}>{value}</option>)}</select></label>
        <label className="grid gap-2 text-sm font-semibold"><span>{uiText("打印文件的第二语言", "Segundo idioma del documento impreso", "Second language of printed document")}</span><select className="min-h-12 rounded-lg border border-grey-300 bg-white px-3 text-base text-ink" value={lang} onChange={e => setLang(e.target.value as Lang)}><option value="es">中文 + Español</option><option value="en">中文 + English</option></select></label>
      </div>
      <div className={submit.kind === "ok" ? "pl-submitted-body" : undefined}>
          {/* ── Encabezado del documento: identidad CN + teléfonos + folio ── */}
          <header className="pl-head mt-5">
            <div className="pl-phones" style={{ fontFamily: MONO_CJK }}>
              <span lang="zh-CN" className="text-ink font-bold">
                电话
              </span>
              <b>{cn.phoneLandline}</b>
              <b>{cn.phone}</b>
              <b className="text-ink">{cn.warehouseEmail}</b>
            </div>
            <div className="pl-company">
              <span lang="zh-CN">{cn.companyCjk}</span>
              {" · "}
              <span className="pl-wm">
                <span className="d">DTD</span> <span className="g">Cargo</span>
              </span>
            </div>
            <div className="pl-doctitle">
              <span lang="zh-CN">装箱单 + 商业发票 · 入仓单</span>{" "}
              <span lang="es">
                {tr(lang, "Packing List + Factura", "Packing List + Invoice")}
              </span>
            </div>
            <div className="pl-headmeta">
              <span lang="zh-CN">仓库地址</span> {cn.addressCjk.replace(/\s+/g, "")}
              <span className="pl-folio">
                {" · "}
                <span lang="zh-CN">编号</span> N.º{" "}
                <input
                  value={folio}
                  onChange={(e) => setFolio(e.target.value)}
                  placeholder="DTD-2026-…"
                  aria-label="Folio / 编号"
                />
              </span>
            </div>
          </header>

          {/* ── SUPPLIER / CLIENT split ── */}
          <div className="pl-info2 mt-3">
            {/* Proveedor */}
            <div className="pl-igroup">
              <div className="pl-ighead">
                <span lang="zh-CN">供应商</span>{" "}
                <span lang="es">{tr(lang, "Proveedor", "Supplier")}</span>
              </div>
              <InfoRow
                labelZh="公司/个人名称"
                labelLat={tr(lang, "Empresa / Persona", "Company / Person")}
                value={company}
                onChange={value => updateField("company", value)}
                placeholder={tr(lang, "公司名称 / Empresa", "公司名称 / Company")}
                autoComplete="organization"
              />
              <InfoRow
                labelZh="邮箱"
                labelLat="Email"
                value={email}
                onChange={setEmail}
                placeholder="email@..."
                type="email"
                autoComplete="email"
              />
              <InfoRow
                labelZh="电话/微信"
                labelLat="Tel / WeChat"
                value={wechat}
                onChange={value => updateField("wechat", value)}
                placeholder="+86 138... / WeChat"
                autoComplete="off"
              />
              <div className="pl-irow pl-irow-addr">
                <span className="pl-il">
                  <span lang="zh-CN">地址</span>{" "}
                  <span lang="es">{tr(lang, "Dirección", "Address")}</span>
                </span>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={tr(lang, "供应商地址 / Dirección", "供应商地址 / Address")}
                  aria-label={tr(lang, "Dirección del proveedor", "Supplier address")}
                  autoComplete="street-address"
                />
                <span className="pl-il pl-il-city">
                  <span lang="zh-CN">城市</span>{" "}
                  <span lang="es">{tr(lang, "Ciudad", "City")}</span>
                </span>
                <input
                  className="pl-in-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder={tr(lang, "城市 / Ciudad", "城市 / City")}
                  aria-label={tr(lang, "Ciudad del proveedor", "Supplier city")}
                />
              </div>
            </div>

            {/* Cliente */}
            <div className="pl-igroup">
              <div className="pl-ighead">
                <span lang="zh-CN">发货标识</span>{" "}
                <span lang="es">{tr(lang, "Referencia de envío", "Shipping reference")}</span>
              </div>
              <div className="pl-irow"><span className="pl-il">唛头 · Shipping Mark</span><strong>{printMarkbox(mark)}</strong></div>
              <div className="pl-irow"><span className="pl-il">订单 ·  {tr(lang, "Compra", "Purchase")}</span><strong>{code}</strong></div>
              <div className="pl-irow">
                <span className="pl-il">
                  <span lang="zh-CN">日期</span>{" "}
                  <span lang="es">{tr(lang, "Fecha", "Date")}</span>
                </span>
                <div className="pl-date-row">
                  <span className="pl-date-cn" lang="zh-CN">
                    {renderDateCN(docDate)}
                  </span>
                  <input
                    type="date"
                    value={docDate}
                    onChange={(e) => setDocDate(e.target.value)}
                    className="pl-date-input no-print"
                    aria-label={tr(lang, "Fecha", "Date")}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* ── Detalle de mercancía ── */}
          <div className="pl-sect-t mt-4">
            <span lang="zh-CN">货物明细</span>{" "}
            <span lang="es">{tr(lang, "Detalle de mercancía", "Goods detail")}</span>
          </div>
          <p className="no-print mt-2 text-sm text-grey-700">不知道 HS 编码时，请说明材质并联系仓库确认，不要猜测。 · Si desconoces el código HS, describe el material y pide confirmación al almacén; no inventes el código.</p>
          <div role="region" aria-label={uiText("产品表，可左右滚动", "Tabla de productos; desplázate horizontalmente para ver todas las columnas", "Product table; scroll horizontally to see all columns")} tabIndex={0} className="mt-1.5 max-w-full overflow-x-auto rounded-[12px] border border-grey-200 focus-visible:outline-2 focus-visible:outline-accion">
            <table aria-label={uiText("标准格式产品", "Productos del formato estándar", "Standard format products")} className="relative w-full border-collapse" style={{ minWidth: 1000 }}>
              <thead>
                <tr>
                  <Th className="c-idx">#</Th>
                  <Th className="c-product" zh="产品" lat={tr(lang, "Producto", "Product")} />
                  <Th zh="货号" lat={tr(lang, "Código de producto", "Product code")} />
                  <Th zh="品牌" lat={tr(lang, "Marca", "Brand")} />
                  <Th zh="其他语言品名" lat={tr(lang, "Otro idioma", "Other language")} />
                  <Th zh="材质 / HS" lat="Material / HS" />
                  <Th zh="箱号" lat={tr(lang, "Nº caja", "Carton no.")} />
                  <Th zh="件数" lat={tr(lang, "Cajas", "Cartons")} />
                  <Th zh="每箱装量" lat={tr(lang, "Uds/caja", "PCS/ctn")} />
                  <Th zh="总数量" lat={tr(lang, "Total uds", "Total PCS")} calc />
                  <Th zh="单价" lat={tr(lang, "P. unit", "Unit price")} />
                  <Th zh="总金额" lat="Total" calc />
                  <Th zh="每箱重" lat={tr(lang, "kg/caja", "kg/ctn")} />
                  <Th zh="总重量" lat={tr(lang, "Peso", "Weight")} calc />
                  <Th zh="每箱体积" lat={tr(lang, "CBM/caja", "CBM/ctn")} />
                  <Th zh="总体积" lat="CBM" calc />
                  <Th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const isChild = r.same === true;
                  const lead = isChild ? leadOf(rows, i) : i;
                  // El hijo se oculta cuando su líder está colapsado (applyCollapse).
                  const hidden = isChild && !expanded.has(lead);
                  const kids = isChild ? 0 : childCountOf(rows, i);
                  const c = calcRow(r); // computados de ESTA fila (display)
                  // El importe visible proviene del DTO ya redondeado; no del producto crudo.
                  const dtoAmount = computeTotals([r]).rows[0]?.amount ?? 0;
                  // Each invoice line shows only its product; the footer sums the full group.
                  const blank = rowIsBlank(r);
                  const dash = "—";
                  const offTitle = "Va en la fila líder de la caja / 填在本箱首行";
                  return (
                    <tr
                      key={i}
                      className={`row${isChild ? " child" : ""}`}
                      style={hidden ? { display: "none" } : undefined}
                    >
                      <td className="c-idx">
                        {isChild ? (
                          <span className="grp" aria-hidden>
                            ⤷
                          </span>
                        ) : (
                          <>
                            {i + 1}
                            {kids > 0 && (
                              <button
                                type="button"
                                className={`grpTog no-print${
                                  expanded.has(i) ? " open" : ""
                                }`}
                                onClick={() => toggleGroup(i)}
                                aria-expanded={expanded.has(i)}
                                aria-label={
                                  expanded.has(i)
                                    ? `Cerrar ítems de la caja ${i + 1} / 收起本箱`
                                    : `Abrir ítems de la caja ${i + 1} / 展开本箱`
                                }
                                title="Abrir / cerrar ítems de esta caja / 展开 / 收起本箱"
                              >
                                <span className="chev" aria-hidden />
                                <span className="cnt">+{kids}</span>
                              </button>
                            )}
                          </>
                        )}
                      </td>
                      <Td className="c-product">
                        <CellInput zh={locale === "zh"} ariaLabel={uiText("产品", "Producto", "Product") + ", " + (i + 1)}
                          value={(locale === "zh" ? r.zh : r.es) ?? ""} onChange={v => setRow(i, locale === "zh" ? "zh" : "es", v)} />
                        <span lang="zh-CN" className="pl-print-product-name">{r.zh}</span>
                      </Td>
                      <Td><CellInput mono ariaLabel={uiText("货号", "Código de producto", "Product code") + ", " + (i + 1)} value={r.code ?? ""} onChange={v => setRow(i, "code", v)} /></Td>
                      <Td><CellInput ariaLabel={uiText("品牌", "Marca", "Brand") + ", " + (i + 1)} value={r.brand ?? ""} onChange={v => setRow(i, "brand", v)} /></Td>
                      <Td className="c-other-name">
                        <CellInput zh={locale !== "zh"} ariaLabel={uiText("西文品名", "Nombre en chino", "Chinese name") + ", " + (i + 1)}
                          value={(locale === "zh" ? r.es : r.zh) ?? ""} onChange={v => setRow(i, locale === "zh" ? "es" : "zh", v)} />
                        <span lang={lang} className="pl-print-product-name">{r.es}</span>
                      </Td>
                      <Td>
                        <CellInput
                          mono
                          ariaLabel={`Material / HS, fila ${i + 1}`}
                          value={r.hs ?? ""}
                          onChange={(v) => setRow(i, "hs", v)}
                        />
                      </Td>
                      {/* Nº de caja: automático (rango consecutivo); el hijo espeja el del líder. */}
                      <CalcTd
                        label={tr(lang, "Nº caja", "Carton no.")}
                        value={cartons[i] || dash}
                      />
                      <Td>
                        {isChild ? (
                          <CellOff ariaLabel={`Cajas, fila ${i + 1}`} value={asStr(r.ctns)} title={offTitle} />
                        ) : (
                          <CellInput
                            num
                            ariaLabel={`Cajas, fila ${i + 1}`}
                            value={asStr(r.ctns)}
                            onChange={(v) => setRow(i, "ctns", v)}
                          />
                        )}
                      </Td>
                      <Td>
                        {isChild ? (
                          <CellOff ariaLabel={`Uds/caja, fila ${i + 1}`} value={asStr(r.perctn)} title={offTitle} />
                        ) : (
                          <CellInput
                            num
                            ariaLabel={`Uds/caja, fila ${i + 1}`}
                            value={asStr(r.perctn)}
                            onChange={(v) => setRow(i, "perctn", v)}
                          />
                        )}
                      </Td>
                      {/* Total uds: same edits qtyDirect; the base shows only its own product quantity. */}
                      {isChild ? (
                        <Td>
                          <CellInput
                            num
                            ariaLabel={`Cantidad, fila ${i + 1}`}
                            value={asStr(r.qtyDirect)}
                            onChange={(v) => setRow(i, "qtyDirect", v)}
                          />
                        </Td>
                      ) : (
                        <CalcTd
                          label={tr(lang, "Total uds", "Total PCS")}
                          value={blank ? dash : fmtInt(c.qty)}
                        />
                      )}
                      <Td>
                        <CellInput
                          num
                          decimals={20}
                          minimumDecimals={2}
                          ariaLabel={`P. unit, fila ${i + 1}`}
                          value={asStr(r.unit)}
                          onChange={(v) => setRow(i, "unit", v)}
                        />
                      </Td>
                      {/* Product amount must never include the other invoice lines in the group. */}
                      <CalcTd
                        label={`Total ${currency}`}
                        value={
                          isChild
                            ? fmtMoney(dtoAmount)
                            : blank
                              ? dash
                              : fmtMoney(dtoAmount)
                        }
                      />
                      <Td>
                        {isChild ? (
                          <CellOff ariaLabel={`kg/caja, fila ${i + 1}`} value={asStr(r.wkg)} title={offTitle} />
                        ) : (
                          <CellInput
                            num
                            ariaLabel={`kg/caja, fila ${i + 1}`}
                            value={asStr(r.wkg)}
                            onChange={(v) => setRow(i, "wkg", v)}
                          />
                        )}
                      </Td>
                      {/* Peso/CBM: van en la fila líder (el hijo aporta 0). */}
                      <CalcTd
                        label={tr(lang, "Peso", "Weight")}
                        value={isChild ? dash : blank ? dash : fmtW(c.weight)}
                      />
                      <Td>
                        {isChild ? (
                          <CellOff decimals={4}
                            ariaLabel={`CBM/caja, fila ${i + 1}`} value={asStr(r.cbm)} title={offTitle} />
                        ) : (
                          <CellInput
                            num
                            decimals={4}
                            ariaLabel={`CBM/caja, fila ${i + 1}`}
                            value={asStr(r.cbm)}
                            onChange={(v) => setRow(i, "cbm", v)}
                          />
                        )}
                      </Td>
                      <CalcTd
                        label="CBM"
                        value={isChild ? dash : blank ? dash : fmtCbm(c.vol)}
                      />
                      <td className="c-act">
                        <button
                          type="button"
                          disabled={rows.length >= 500}
                          onClick={() => { addChild(i); setRowsRevision(v => v + 1); }}
                          className="rowadd no-print"
                          aria-label={`Agregar ítem en la caja de la fila ${i + 1} / 同箱加货`}
                          title="Agregar ítem en esta caja / 同箱加货"
                        >
                          + 同箱 · {tr(lang, "Misma caja", "Same box")}
                        </button>
                        <button
                          type="button"
                          onClick={event => { if (isChild) { removeRow(i); setRowsRevision(v => v + 1); } else { standardReturnFocus.current = event.currentTarget; setStandardRemove(i); } }}
                          className="rowdel no-print"
                          aria-label={`Quitar fila ${i + 1} / 删除行`}
                          title="Quitar fila / 删除行"
                        >
                          <CloseIcon size={15} /> {tr(lang, "Quitar", "Remove")}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={7} className="tfoot-lab">
                    <span lang="zh-CN">总计</span> · {tr(lang, "Totales", "Totals")}
                  </td>
                  <td className="tfoot-v">{fmtInt(totals.ctns)}</td>
                  <td />
                  <td className="tfoot-v">{fmtInt(totals.qty)}</td>
                  <td className="tfoot-lab" style={{ textAlign: "right" }}>
                    {currency}
                  </td>
                  <td className="tfoot-v">{fmtMoney(totals.amount)}</td>
                  <td />
                  <td className="tfoot-v">{fmtW(totals.weight)} kg</td>
                  <td />
                  <td className="tfoot-v">{fmtCbm(totals.cbm)} m³</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Firma y sello del proveedor — solo en impresión/PDF (Norte packlist).
              Espacio para que el proveedor firme y estampe su sello al imprimir. */}
          <div className="pl-sign">
            <div>
              <div className="pl-sign-line" />
              <div className="pl-sign-lab">
                <span lang="zh-CN">供应商签字</span> ·{" "}
                {tr(lang, "Firma del proveedor", "Supplier signature")}
              </div>
            </div>
            <div>
              <div className="pl-sign-line" />
              <div className="pl-sign-lab">
                <span lang="zh-CN">盖章</span> · {tr(lang, "Sello de la empresa", "Company stamp")}
              </div>
            </div>
            <div>
              <div className="pl-sign-line" />
              <div className="pl-sign-lab">
                <span lang="zh-CN">日期</span> · {tr(lang, "Fecha", "Date")}
              </div>
            </div>
          </div>

          {/* Totales en vivo, sticky SOLO en móvil. Live region: el lector anuncia
              los totales mientras el proveedor edita las filas. */}
          <div
            className="no-print sm:hidden sticky bottom-0 z-10 -mx-6 mt-4 border-t border-grey-200 bg-white/95 px-6 py-2.5 backdrop-blur-sm"
            role="status"
            aria-live="polite"
            aria-label="Totales en vivo / 实时总计"
          >
            <div className="flex items-center justify-between gap-2 text-[11px] text-grey-700">
              <span lang="zh-CN" className="font-semibold text-ink">
                总计 · {tr(lang, "Totales", "Totals")}
              </span>
              <div
                className="flex flex-wrap items-center justify-end gap-x-3 gap-y-0.5 text-ink"
                style={{ fontFamily: MONO_CJK }}
              >
                <span>{fmtInt(totals.qty)} uds</span>
                <span>
                  {currency} {fmtMoney(totals.amount)}
                </span>
                <span>{fmtW(totals.weight)} kg</span>
                <span>{fmtCbm(totals.cbm)} m³</span>
              </div>
            </div>
          </div>

          {/* Agregar / quitar filas */}
          <div className="no-print mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={rows.length >= 500} onClick={() => { addRows(1); setRowsRevision(v => v + 1); }} className="addbtn">
              + 1 {tr(lang, "fila", "row")} / 加一行
            </button>
            <button type="button" disabled={rows.length > 495} onClick={() => { addRows(5); setRowsRevision(v => v + 1); }} className="addbtn">
              + 5 {tr(lang, "filas", "rows")} / 加五行
            </button>
          </div>

          {/* Nota opcional */}
          <div className="no-print mt-5 flex flex-col gap-1.5">
            <label className="text-[11px] font-semibold tracking-[0.04em] text-grey-500">
              <span lang="zh-CN">备注 (可选)</span>
              <span lang="es"> · {tr(lang, "Nota (opcional)", "Note (optional)")}</span>
            </label>
            <textarea
              aria-label={uiText("备注（选填）", "Observaciones (opcional)", "Notes (optional)")}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              maxLength={2000}
              placeholder="备注… / Observaciones…"
              className="px-3 py-2 rounded-[8px] bg-white border border-grey-200 outline-none text-[13px] text-ink leading-[1.5] focus:border-accion resize-y"
            />
          </div>

          {/* ── Reglas de ingreso a bodega (trilingüe, parte del documento) ── */}
          <section className="pl-rules mt-6">
            <div className="pl-rules-head">
              <span lang="zh-CN">入仓注意事项</span>{" "}
              <span lang="es">
                · {tr(lang, "Reglas de ingreso a bodega", "Warehouse intake rules")}
              </span>
            </div>
            <ol className="pl-rules-list">
              {WAREHOUSE_RULES.map((rule, i) => (
                <li key={i} className="pl-rule">
                  <span className="pl-rule-n">{i + 1}</span>
                  <span className="pl-rule-body">
                    <span lang="zh-CN" className="pl-rule-zh">
                      {rule.zh}
                    </span>{" "}
                    <span lang="es" className="pl-rule-lat">
                      {tr(lang, rule.es, rule.en)}
                    </span>
                    {rule.contact && (
                      <b className="pl-rule-contact" style={{ fontFamily: MONO_CJK }}>
                        {" "}
                        吴小姐 · {cn.phoneCjk} · WeChat {cn.wechatId}
                      </b>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {/* ── Footer de bodega: dirección de recepción (copy-paste) ── */}
          <section className="pl-wh mt-6">
            <div className="pl-wh-head">
              <button
                type="button"
                onClick={copyWarehouse}
                className={`pl-wh-copy${copiedWh ? " done" : ""}`}
              >
                {copiedWh ? (
                  <>
                    <CheckIcon size={13} /> {tr(lang, "Copiado", "Copied")} / 已复制
                  </>
                ) : (
                  <>
                    <DownloadIcon size={13} /> {tr(lang, "Copiar", "Copy")} / 复制
                  </>
                )}
              </button>
              <span>
                <span lang="zh-CN">收货信息</span> ·{" "}
                <span lang="es">{tr(lang, "Dirección de recepción", "Warehouse address")}</span>
              </span>
            </div>
            <pre className="pl-wh-body" style={{ fontFamily: MONO_CJK }}>
              {whText}
            </pre>
          </section>
      </div>

      {/* Estilos del documento (clases locales, tokens de marca pública). */}
      <style>{`
        /* ── SDD-0308 · Pantalla completa ──────────────────────────────────
              Sirve para los DOS caminos y por eso no depende de :fullscreen:

              · Fullscreen nativo — el elemento ya ocupa la pantalla; el
                position:fixed es inocuo y el fondo evita el negro por defecto
                que pinta el navegador detrás del elemento.
              · Respaldo CSS — cuando el navegador rechaza la API (iframe sin
                allow, iOS Safari), esto es lo único que expande.

              overflow:auto es imprescindible: la tabla es más alta que la
              pantalla y sin scroll propio el proveedor no llegaría a las
              últimas filas ni al botón de enviar. */
        .pl-doc.pl-max {
          position: fixed; inset: 0; z-index: 90;
          margin: 0; border-radius: 0; border: 0;
          width: 100%; max-width: none; height: 100%;
          overflow: auto; overscroll-behavior: contain;
          background: var(--color-white);
          padding: 20px clamp(16px, 3vw, 40px) 40px;
        }
        /* En pantalla completa la tabla usa todo el ancho: el min-width de 1000px
           deja de mandar y las once columnas se reparten lo que haya. */
        .pl-doc.pl-max table { min-width: 0 !important; }
        /* El navegador pinta negro detrás del elemento en fullscreen nativo. */
        .pl-doc:fullscreen { background: var(--color-white); }
        .pl-doc:fullscreen::backdrop { background: var(--color-white); }
        /* En papel el modo expandido no existe: manda el CSS de impresión. */
        @media print {
          .pl-doc.pl-max {
            position: static; height: auto; overflow: visible; padding: 0;
          }
        }

        /* ── Foco de teclado visible (todos los controles custom anulan el outline
              nativo con outline:0/border:0 → sin esto el tabbing es invisible). ── */
        .pl-doc :is(input,button,select,textarea):focus-visible {
          outline: 2px solid var(--color-ink); outline-offset: -1px; border-radius: 4px;
        }
        .pl-doc .pl-cell:focus-visible { outline-offset: -2px; }

        /* ── Toolbar buttons ── */
        .pl-doc .tbtn {
          appearance: none; cursor: pointer;
          display: inline-flex; align-items: center; gap: 6px;
          font: 600 12.5px/1 var(--font-archivo), system-ui, sans-serif;
          border: 1px solid var(--color-grey-200); background: var(--color-white);
          color: var(--color-grey-700); border-radius: 8px;
          padding: 8px 12px; min-height: 36px;
        }
        .pl-doc .tbtn:hover { border-color: var(--color-accion); color: var(--color-accion-text); }
        .pl-doc .tbtn svg { width: 14px; height: 14px; }
        .pl-doc .tbtn-primary {
          background: var(--color-accion); border-color: var(--color-accion); color: var(--color-on-accion);
        }
        .pl-doc .tbtn-primary:hover { background: var(--color-accion-hover); border-color: var(--color-accion-hover); color: var(--color-on-accion); }
        .pl-doc .tbtn-print {
          background: var(--color-ink); border-color: var(--color-ink); color: var(--color-white);
        }
        .pl-doc .tbtn-print:hover { background: var(--color-ink); border-color: var(--color-ink); color: var(--color-white); opacity: 0.9; }
        .pl-doc .lang-seg {
          display: inline-flex; border: 1px solid var(--color-grey-200);
          border-radius: 8px; overflow: hidden;
        }
        .pl-doc .lang-seg button {
          appearance: none; border: 0; background: var(--color-white);
          color: var(--color-grey-700); cursor: pointer;
          font: 700 12px/1 var(--font-archivo), system-ui, sans-serif;
          padding: 9px 12px; min-height: 36px;
        }
        .pl-doc .lang-seg button.on { background: var(--color-ink); color: var(--color-on-accent); }

        /* ── Document header ── */
        .pl-head {
          position: relative; text-align: center;
          border-bottom: 2px solid var(--color-ink); padding-bottom: 12px;
        }
        .pl-phones {
          position: absolute; top: 0; right: 0; text-align: right;
          display: flex; flex-direction: column;
          font: 600 10px/1.5 var(--font-jetbrains-mono), ui-monospace, monospace;
          color: var(--color-grey-700);
        }
        .pl-phones b { color: var(--color-ink); font-weight: 600; }
        .pl-company {
          font: 700 20px/1.25 var(--font-archivo), system-ui, sans-serif;
          color: var(--color-ink);
        }
        .pl-wm { font-weight: 900; letter-spacing: -0.02em; }
        .pl-wm .d { color: var(--color-wine); }
        .pl-wm .g { color: var(--color-ink); }
        .pl-doctitle {
          font: 700 14px/1.2 var(--font-archivo), system-ui, sans-serif;
          color: var(--color-grey-700); margin-top: 4px;
        }
        .pl-doctitle [lang="zh-CN"] { color: var(--color-wine); font-size: 13px; margin-right: 6px; }
        .pl-headmeta {
          font: 600 10px/1.4 var(--font-archivo), system-ui, sans-serif;
          letter-spacing: 0.06em; text-transform: uppercase;
          color: var(--color-grey-500); margin-top: 5px;
        }
        .pl-headmeta [lang="zh-CN"] { text-transform: none; letter-spacing: 0; }
        .pl-folio { color: var(--color-wine); }
        .pl-folio input {
          border: 0; outline: 0; background: transparent;
          font: 600 11px/1 var(--font-jetbrains-mono), ui-monospace, monospace;
          color: var(--color-ink); width: 130px; text-transform: none; letter-spacing: 0;
        }
        .pl-folio input:focus { background: var(--color-accion-tint); }

        /* ── SUPPLIER / CLIENT ── */
        .pl-info2 {
          display: grid; grid-template-columns: 1fr 1fr; gap: 0;
          border: 1px solid var(--color-grey-200); border-radius: 8px; overflow: hidden;
        }
        .pl-igroup { border-right: 1px solid var(--color-grey-200); }
        .pl-igroup:last-child { border-right: 0; }
        .pl-ighead {
          font: 700 9px/1 var(--font-archivo), system-ui, sans-serif;
          letter-spacing: 0.1em; text-transform: uppercase;
          color: var(--color-ink); background: var(--color-grey-100);
          padding: 7px 11px; border-bottom: 1px solid var(--color-grey-200);
        }
        .pl-ighead [lang="zh-CN"] { letter-spacing: 0; }
        .pl-irow {
          display: flex; align-items: center;
          border-bottom: 1px solid var(--color-grey-200); min-height: 32px;
        }
        .pl-irow:last-child { border-bottom: 0; }
        .pl-il {
          flex: 0 0 28%;
          font: 600 9.5px/1.25 var(--font-archivo), system-ui, sans-serif;
          color: var(--color-grey-500); padding: 4px 9px;
        }
        .pl-il [lang="zh-CN"] { color: var(--color-grey-700); font-weight: 700; }
        .pl-irow input {
          flex: 1; border: 0; outline: 0; background: transparent;
          font: 500 12px var(--font-archivo), system-ui, sans-serif;
          color: var(--color-ink); padding: 6px 9px;
          border-left: 1px dotted var(--color-grey-200); min-width: 0;
        }
        .pl-irow input:focus { background: var(--color-accion-tint); }
        .pl-irow input::placeholder { color: var(--color-grey-500); }
        .pl-irow-addr .pl-il { flex: 0 0 17%; }
        .pl-irow-addr .pl-il-city { flex: 0 0 auto; padding-left: 6px; padding-right: 3px; }
        .pl-irow-addr .pl-in-city { flex: 0 0 18%; }
        .pl-date-row {
          flex: 1; display: flex; align-items: center; gap: 9px;
          border-left: 1px dotted var(--color-grey-200); padding: 4px 9px;
        }
        .pl-date-cn {
          font: 700 13px/1.2 var(--font-noto-sc), 'Noto Sans SC', sans-serif;
          color: var(--color-ink); white-space: nowrap;
        }
        .pl-datebtn {
          appearance: none; border: 0; background: transparent; cursor: pointer;
          color: var(--color-ink); padding: 2px; display: inline-flex; margin-left: auto;
        }
        .pl-datebtn svg { width: 17px; height: 17px; }
        .pl-date-input { width: 100%; min-width: 0; }

        /* ── Goods table ── */
        .pl-sect-t {
          font: 700 12px/1 var(--font-archivo), system-ui, sans-serif;
          color: var(--color-ink); letter-spacing: 0.04em;
          display: flex; align-items: baseline; justify-content: center; gap: 8px;
        }
        .pl-sect-t [lang="zh-CN"] { color: var(--color-ink); font-size: 13px; letter-spacing: 0; }
        .pl-doc .row td { border-top: 1px solid var(--color-grey-200); }
        .pl-doc thead th {
          background: var(--color-grey-100);
          color: var(--color-ink);
          font: 700 9.5px/1.25 var(--font-archivo), system-ui, sans-serif;
          padding: 7px 5px;
          border-bottom: 1px solid var(--color-grey-200);
          text-align: center;
          vertical-align: middle;
        }
        .pl-doc thead th .th-zh { display: block; font-size: 10px; }
        .pl-doc thead th .th-lat {
          display: block; font-size: 8.5px; font-weight: 600;
          color: var(--color-grey-500); text-transform: uppercase;
          letter-spacing: 0.02em; margin-top: 1px;
        }
        .pl-doc tbody td { padding: 0; height: 32px; }
        .pl-doc td.c-idx {
          width: 26px; text-align: center;
          font: 600 11px var(--font-jetbrains-mono), ui-monospace, monospace;
          color: var(--color-grey-500); background: var(--color-grey-100);
        }
        .pl-doc td.calc {
          text-align: right; padding: 0 7px;
          font: 600 11.5px var(--font-jetbrains-mono), ui-monospace, monospace;
          color: var(--color-ink); background: var(--color-accion-tint); white-space: nowrap;
        }
        .pl-doc td.c-del, .pl-doc td.c-act { width: 64px; text-align: center; white-space: nowrap; }
        .pl-doc .pl-cell {
          width: 100%; height: 100%; border: 0; outline: 0; background: transparent;
          font: 500 12px var(--font-archivo), system-ui, sans-serif;
          color: var(--color-ink); padding: 4px 7px;
        }
        .pl-doc .pl-cell:focus { background: var(--color-accion-tint); }
        .pl-doc .pl-cell.mono { font-family: var(--font-jetbrains-mono), ui-monospace, monospace; }
        .pl-doc .pl-cell.num { text-align: right; font-family: var(--font-jetbrains-mono), ui-monospace, monospace; }
        .pl-doc .pl-cell.zh { font-family: var(--font-noto-sc), 'Noto Sans SC', sans-serif; }
        /* ── Caja Padre (SDD-0097): sub-ítem readonly + fila hija + toggle grupo ── */
        .pl-doc .pl-cell.off {
          color: var(--color-grey-500); cursor: not-allowed;
          background: repeating-linear-gradient(45deg,
            var(--color-grey-100), var(--color-grey-100) 4px,
            var(--color-white) 4px, var(--color-white) 8px);
        }
        .pl-doc tr.child > td { background: var(--color-grey-100); }
        .pl-doc tr.child > td:first-child { border-left: 3px solid var(--color-ink); }
        .pl-doc td.c-idx .grp { color: var(--color-ink); font-size: 14px; font-weight: 700; line-height: 1; }
        .pl-doc .grpTog {
          display: inline-flex; align-items: center; gap: 3px; margin-top: 3px;
          appearance: none; border: 0; cursor: pointer;
          background: var(--color-accion-tint); color: var(--color-accion-text);
          font: 700 8.5px/1 var(--font-jetbrains-mono), ui-monospace, monospace;
          border-radius: 999px; padding: 3px 7px; min-height: 0;
        }
        .pl-doc .grpTog:hover { background: color-mix(in srgb, var(--color-accion) 14%, transparent); }
        .pl-doc .grpTog .chev {
          width: 0; height: 0; border-left: 4px solid currentColor;
          border-top: 3px solid transparent; border-bottom: 3px solid transparent;
          transition: transform .12s;
        }
        .pl-doc .grpTog.open .chev { transform: rotate(90deg); }
        .pl-doc .rowadd {
          appearance: none; cursor: pointer; border: 0; background: transparent;
          color: var(--color-accion-text); font: 700 17px/1 var(--font-archivo), system-ui, sans-serif;
          display: inline-grid; place-items: center;
          min-width: 30px; min-height: 32px; border-radius: 8px;
        }
        .pl-doc .rowadd:hover { background: var(--color-accion-tint); }
        .pl-doc .rowdel {
          appearance: none; cursor: pointer; border: 0; background: transparent;
          color: var(--color-grey-500); line-height: 1;
          display: inline-grid; place-items: center;
          min-width: 30px; min-height: 32px; border-radius: 8px;
        }
        .pl-doc .rowdel:hover { color: var(--color-status-danger); background: color-mix(in srgb, var(--color-status-danger) 8%, transparent); }
        .pl-doc tfoot td {
          border-top: 1px solid var(--color-grey-200);
          font: 700 11.5px var(--font-jetbrains-mono), ui-monospace, monospace;
          padding: 8px 7px; background: var(--color-grey-100);
        }
        .pl-doc tfoot .tfoot-lab {
          text-align: right;
          font-family: var(--font-archivo), system-ui, sans-serif;
          color: var(--color-ink);
        }
        .pl-doc tfoot .tfoot-v { text-align: right; color: var(--color-ink); white-space: nowrap; }
        .pl-doc .addbtn {
          appearance: none; cursor: pointer;
          display: inline-flex; align-items: center;
          font: 600 12px/1 var(--font-archivo), system-ui, sans-serif;
          border: 1px dashed var(--color-grey-300); background: var(--color-white);
          color: var(--color-grey-700); border-radius: 8px;
          padding: 8px 14px; min-height: 36px;
        }
        .pl-doc .addbtn:hover { border-color: var(--color-accion); color: var(--color-accion-text); }

        /* ── Warehouse footer ── */
        /* ── Reglas de ingreso a bodega (número único de color, sin el gris del <ol>) ── */
        .pl-rules { border: 1px solid var(--color-grey-200); border-radius: 8px; padding: 13px 15px; }
        .pl-rules-head { font: 700 11px/1.2 var(--font-archivo); color: var(--color-ink); margin-bottom: 9px; }
        .pl-rules-head [lang="zh-CN"] { color: var(--color-ink); }
        .pl-rules-list { list-style: none; margin: 0; padding: 0; }
        .pl-rule { display: flex; gap: 7px; margin-bottom: 5px; font: 400 10.5px/1.5 var(--font-archivo); color: var(--color-grey-700); }
        .pl-rule:last-child { margin-bottom: 0; }
        .pl-rule-n { flex-shrink: 0; font-weight: 700; color: var(--color-ink); }
        .pl-rule-zh { font-family: var(--font-noto-sc), var(--font-archivo); }
        .pl-rule-lat { color: var(--color-grey-700); }
        .pl-rule-contact { color: var(--color-ink); }
        @media (max-width: 720px) { .pl-rule { font-size: 11.5px; } }
        .pl-wh { border: 1px solid var(--color-grey-200); border-radius: 8px; overflow: hidden; }
        .pl-wh-head {
          display: flex; align-items: center; gap: 9px;
          background: var(--color-grey-100); padding: 6px 11px;
          border-bottom: 1px solid var(--color-grey-200);
          font: 700 9.5px/1.3 var(--font-archivo), system-ui, sans-serif;
          letter-spacing: 0.06em; text-transform: uppercase; color: var(--color-ink);
        }
        .pl-wh-head [lang="zh-CN"] { letter-spacing: 0; }
        .pl-wh-copy {
          appearance: none; cursor: pointer;
          display: inline-flex; align-items: center; gap: 5px;
          border: 1px solid var(--color-accion); background: var(--color-white);
          color: var(--color-accion-text);
          font: 700 10px/1 var(--font-archivo), system-ui, sans-serif;
          border-radius: 999px; padding: 5px 10px;
          text-transform: none; letter-spacing: 0;
        }
        .pl-wh-copy:hover { background: var(--color-accion-tint); }
        .pl-wh-copy.done { background: var(--color-accion); color: var(--color-on-accion); border-color: var(--color-accion); }
        .pl-wh-copy svg { width: 13px; height: 13px; }
        .pl-wh-body {
          margin: 0; padding: 10px 12px;
          font: 500 11.5px/1.7 var(--font-noto-sc), var(--font-jetbrains-mono), monospace;
          color: var(--color-ink); white-space: pre-wrap; word-break: break-word;
        }

        /* ── Móvil: SUPPLIER/CLIENT a 1 columna; filas compuestas se parten ── */
        @media (max-width: 720px) {
          .pl-info2 { grid-template-columns: 1fr; }
          .pl-igroup { border-right: 0; border-bottom: 1px solid var(--color-grey-200); }
          .pl-igroup:last-child { border-bottom: 0; }
          .pl-phones { position: static; text-align: center; flex-direction: row; flex-wrap: wrap; gap: 4px 10px; justify-content: center; margin-bottom: 6px; }
          .pl-irow-addr { flex-wrap: wrap; }
          .pl-irow-addr .pl-il { flex: 0 0 28% !important; }
          .pl-irow-addr input { flex: 1 1 60% !important; }
          .pl-irow-addr .pl-il-city { flex: 0 0 28% !important; border-top: 1px dotted var(--color-grey-200); }
          .pl-irow-addr .pl-in-city { flex: 1 1 60% !important; border-top: 1px dotted var(--color-grey-200); }
          .pl-irow input { font-size: 14px; min-height: 34px; }
          .pl-cell { font-size: 14px !important; padding: 7px !important; }

          /* P11 · legibilidad de labels en pantallas chicas (contraste + tamaño). */
          .pl-il { font-size: 11px; }
          .pl-doc thead th .th-lat { font-size: 10px; color: var(--color-grey-700); }

          /* P10 · inputs editables con afordancia (se ven "rellenables", no texto). */
          .pl-irow input, .pl-folio input { background: var(--color-grey-100); border-radius: 4px; }

          /* P8 · targets de toque ≥40px en móvil. */
          .pl-datebtn svg { width: 22px; height: 22px; }
          .pl-datebtn { padding: 8px; }
          .pl-wh-copy { padding: 9px 13px; }
          .pl-hist-restore { min-height: 40px; padding: 9px 14px; }

          /* P4 · congelar identidad de fila (#, Marca) al scrollear los números:
                la tabla mide min-width:1000px → sin freeze el proveedor pierde
                en qué producto está. Solo móvil; no afecta impresión ni desktop. */
          .pl-doc thead th.c-idx, .pl-doc td.c-idx {
            position: sticky; left: 0; z-index: 3;
            background: var(--color-grey-100);
          }
          .pl-doc thead th.c-mk, .pl-doc td.c-mk {
            position: sticky; left: 26px; z-index: 3;
            min-width: 84px;
            background: var(--color-white);
            box-shadow: inset -1px 0 0 var(--color-grey-200);
          }
          .pl-doc thead th.c-mk { background: var(--color-grey-100); }
        }

        /* Firma/sello: oculto en pantalla (form self-service), visible al imprimir. */
        .pl-doc .pl-sign { display: none; }

        /* ── Impresión: 1 página A4 horizontal, sin chrome ni columna borrar. ── */
        @media print {
          .pl-doc input::placeholder, .pl-doc textarea::placeholder { color: transparent !important; opacity: 0 !important; }
          .no-print { display: none !important; }
          /* VIS-02 V3: documento formal chino. La UI conserva Noto Sans SC. */
          .pl-doc [lang="zh-CN"] {
            font-family: var(--f-cn-document) !important;
          }
          .pl-doc .pl-sign {
            display: grid !important;
            grid-template-columns: repeat(3, 1fr);
            gap: 22px;
            margin-top: 26px;
            page-break-inside: avoid;
          }
          .pl-doc .pl-sign-line { height: 42px; border-bottom: 1px solid var(--color-ink); }
          .pl-doc .pl-sign-lab {
            margin-top: 5px;
            font-size: 9.5px;
            color: var(--color-grey-700);
            text-align: center;
          }
          .pl-doc { border: 0 !important; box-shadow: none !important; padding: 0 !important; }

          .pl-doc td.c-del, .pl-doc td.c-act,
          .pl-doc .rowdel, .pl-doc .rowadd, .pl-doc .grpTog { display: none !important; }
          /* Caja Padre: en papel TODOS los sub-ítems se imprimen (aunque estén colapsados). */
          .pl-doc tr.child { display: table-row !important; }
          .pl-doc tbody td { height: 26px; }
          .pl-doc thead { display: table-header-group; }
          .pl-doc tr { page-break-inside: avoid; }
          .pl-doc td.calc { background: var(--color-accion-tint) !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .pl-doc .pl-cell, .pl-doc td.calc, .pl-doc tfoot td, .pl-doc .pl-print-number { font-size: 10px; }
          .pl-doc .pl-print-number { padding-inline: 7px; white-space: nowrap; text-align: right; font-family: var(--font-jetbrains-mono), ui-monospace, monospace; }
          .pl-date-hidden { display: none !important; }
          .pl-datebtn { display: none !important; }
          .pl-wh { page-break-inside: avoid; }
        }
        @media screen {
          .pl-doc .pl-submitted-body { display: none; }
          .pl-doc .tbtn, .pl-doc .rowadd, .pl-doc .rowdel, .pl-doc .pl-datebtn { min-height: 44px; border: 1px solid var(--color-grey-300); background: var(--color-white); color: var(--color-ink); border-radius: 8px; padding: 8px; cursor: pointer; }
          .pl-doc .rowadd, .pl-doc .rowdel { width: auto; display: flex; align-items: center; gap: 4px; white-space: nowrap; }
          .pl-doc .c-act { min-width: 130px; }
          .pl-doc .pl-cell, .pl-doc .pl-irow input { border: 1px solid var(--color-grey-300); border-radius: 6px; background: var(--color-white); min-height: 36px; }
          .pl-doc td.calc, .pl-doc input[readonly] { background: var(--color-grey-100); color: var(--color-grey-700); }
          .pl-doc button:hover, .pl-doc a.tbtn:hover { background: var(--color-grey-100); color: var(--color-ink); }
          .pl-doc :is(button, a, input, select, textarea):focus-visible { outline: 2px solid var(--color-ink); outline-offset: 2px; }
          .pl-doc button:disabled { cursor: not-allowed; }
          .pl-doc .pl-print-product-name { display: none; }
          .pl-doc .pl-date-cn { display: none; }
          .pl-doc :is(input, textarea, select) { min-height: 48px; font-size: 16px; }
          .pl-doc :is(button, .addbtn, .grpTog) { min-height: 44px; min-width: 44px; }
          .pl-doc .pl-cell { min-width: 100px; }
          .pl-doc .c-product .pl-cell { min-width: 170px; }
          .pl-doc .pl-headmeta { overflow-wrap: anywhere; }
          .pl-doc .pl-il { color: var(--color-grey-700); font-size: 12px; }
          .pl-doc .pl-ighead { font-size: 12px; line-height: 1.4; }
          .pl-doc :is(.pl-ighead, .pl-sect-t, .pl-rules-head) { color: var(--color-ink); }
        }
        @media screen and (max-width: 640px) {
          .pl-doc { padding: 16px; min-width: 0; }
          .pl-doc .pl-info2 { grid-template-columns: minmax(0,1fr); }
          .pl-doc .pl-irow-addr { flex-wrap: wrap; }
          .pl-doc .pl-irow-addr input { flex: 1 1 60%; }
        }
        @media print {
          .pl-doc .c-product .pl-cell, .pl-doc .c-other-name .pl-cell { display: none !important; }
          .pl-doc .pl-print-product-name { display: block !important; }
        }
      `}</style>
    </section>
    </fieldset>
  );
  return (<>
    <PackingListGuidedForm locale={locale} code={code} mark={printMarkbox(mark)} fieldOrigins={fieldOrigins} draftRestored={draftRestored}
      fields={{ company, email, wechat, address, city, folio, docDate, currency, note, lang }}
      onField={updateField} rowsRevision={rowsRevision} rows={rows} setRow={setRow} addGroup={() => addRows(1)}
      addProduct={addChild} removeProduct={removeRow} removeGroup={removeGroup}
      submit={displaySubmit} onSubmit={handleSubmit} onEdit={() => setSubmit({ kind: "idle" })}
      errors={displayErrors} saveIsManual={saveStatus.tone === "pulse"} saveFailed={saveStatus.kind === "error"} saveStatus={saveStatus.kind === "error" ? uiText("无法在此设备保存草稿。请保持页面打开。", "No se pudo guardar el borrador en este navegador. Mantén esta página abierta.", "Could not save the draft in this browser. Keep this page open.") : saveStatus.kind === "saved" ? `${uiText("草稿已保存在此设备", "Borrador guardado en este dispositivo", "Draft saved on this device")} · ${fmtTs(saveStatus.timestamp!)} ` : saveStatus.kind === "restored" ? uiText("已恢复草稿版本", "Versión del borrador restaurada", "Draft version restored") : ""} onSave={saveVersion}
      history={history} onRestore={restore} attachments={attachments} attachmentsSummary={attachmentsSummary} delivery={delivery}
      onPrintLabels={onPrintLabels} onPreview={() => setDocumentOpen(true)} excelHref={excelHref} standardDocument={standardDocument} onCaptureChange={() => setStandardRemove(null)} />
    {documentOpen && <PackingListDocumentPreview fields={{ company, email, wechat, address, city, folio, docDate, currency, note, lang }} rows={rows} mark={printMarkbox(mark)} code={code} locale={locale} onClose={() => setDocumentOpen(false)} />}

    </>
  );
}

// ── Helpers / subcomponentes ─────────────────────────────────────

/** i18n mínimo: elige la columna latina según `lang` (ZH va aparte, siempre). */
function tr(lang: Lang, es: string, en: string): string {
  return lang === "en" ? en : es;
}

function asStr(v: string | number | undefined): string {
  return v == null ? "" : String(v);
}

// ── Caja Padre (SDD-0097) · agrupación por caja, portado de packlist.js ──────
// Display-only en el form (el server re-suma con computeTotals, fuente única).
// Estos helpers operan sobre `rows` SIN filtrar (index-aligned con la tabla),
// a diferencia de computeTotals que descarta filas vacías.

/** Coerción numérica tolerante a coma decimal (espejo del num() del módulo puro). */
function rowNum(v: string | number | undefined): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (typeof v === "string") {
    const s = v.trim();
    if (!s) return 0;
    const n = Number(s.replace(",", "."));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

/** Computados de UNA fila (mismas fórmulas que rowCalc del módulo puro). */
type RowCalc = { qty: number; amount: number; weight: number; vol: number };
function calcRow(r: PackingListRowInput): RowCalc {
  const unit = rowNum(r.unit);
  if (r.same === true) {
    const qty = rowNum(r.qtyDirect);
    return { qty, amount: qty * unit, weight: 0, vol: 0 };
  }
  const ctns = rowNum(r.ctns);
  const perctn = rowNum(r.perctn);
  const wkg = rowNum(r.wkg);
  const cbm = rowNum(r.cbm);
  const qty = ctns * perctn;
  return { qty, amount: qty * unit, weight: ctns * wkg, vol: ctns * cbm };
}

/**
 * Reindexa el Set de líderes expandidos cuando una fila entra/sale en `at`.
 * delta=+1 (inserción) / -1 (borrado). Los índices ≥ `at` se desplazan; un líder
 * borrado (delta=-1, lead===at) deja de estar expandido.
 */
function shiftExpanded(prev: Set<number>, at: number, delta: 1 | -1): Set<number> {
  const next = new Set<number>();
  for (const lead of prev) {
    if (delta === -1 && lead === at) continue; // el líder borrado se descarta
    next.add(lead >= at ? lead + delta : lead);
  }
  return next;
}

/** Índice de la fila LÍDER de la caja a la que pertenece `i` (sube por las `same`). */
function leadOf(rows: PackingListRowInput[], i: number): number {
  let k = i;
  while (k > 0 && rows[k] && rows[k].same === true) k--;
  return k;
}

/** Nº de hijos `same` consecutivos que cuelgan del líder en `i` (0 si no es líder). */
function childCountOf(rows: PackingListRowInput[], i: number): number {
  if (rows[i]?.same === true) return 0;
  let n = 0;
  let k = i + 1;
  while (k < rows.length && rows[k]?.same === true) {
    n++;
    k++;
  }
  return n;
}

/**
 * N.º de caja automático (espejo de recalcCartons): rangos consecutivos. El líder
 * con n=round(ctns) cajas toma `start..start+n-1` (o `start` si n=1); los hijos
 * `same` espejan el rango de su líder; `start` avanza. Devuelve un string por fila,
 * index-aligned con `rows`.
 */
function cartonRanges(rows: PackingListRowInput[]): string[] {
  const out = new Array<string>(rows.length).fill("");
  let start = 1;
  let lastRange = "";
  rows.forEach((r, i) => {
    if (r.same === true) {
      out[i] = lastRange; // el hijo espeja el rango del líder
      return;
    }
    const n = Math.round(rowNum(r.ctns));
    if (n > 0) {
      lastRange = n === 1 ? String(start) : `${start}-${start + n - 1}`;
      start += n;
    } else {
      lastRange = "";
    }
    out[i] = lastRange;
  });
  return out;
}

/**
 * ¿La fila editable está totalmente vacía? (todos sus campos en blanco/0). Para
 * mostrar em-dash en las celdas calculadas de filas sin datos → la tabla se ve
 * "lista para llenar", no "con ceros". Solo display; no afecta `computeTotals`.
 */
function rowIsBlank(r: PackingListRowInput): boolean {
  const vals = [
    r.brand,
    r.code,
    r.zh,
    r.es,
    r.hs,
    r.carton,
    r.ctns,
    r.perctn,
    r.unit,
    r.wkg,
    r.cbm,
  ];
  return vals.every((v) => asStr(v).trim() === "");
}

function InfoRow({
  labelZh,
  labelLat,
  value,
  onChange,
  placeholder,
  type = "text",
  mono = false,
  autoComplete,
}: {
  labelZh: string;
  labelLat: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  mono?: boolean;
  autoComplete?: string;
}) {
  return (
    <div className="pl-irow">
      <span className="pl-il">
        <span lang="zh-CN">{labelZh}</span> <span lang="es">{labelLat}</span>
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-label={labelLat}
        style={mono ? { fontFamily: MONO_CJK } : undefined}
      />
    </div>
  );
}

function Th({
  zh,
  lat,
  calc = false,
  className,
  children,
}: {
  zh?: string;
  lat?: string;
  calc?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  if (children !== undefined) return <th className={className}>{children}</th>;
  return (
    <th className={className}>
      {zh && (
        <span className="th-zh" lang="zh-CN">
          {zh}
        </span>
      )}
      {lat && (
        <span className="th-lat" lang="es">
          {lat}
          {calc ? " · auto" : ""}
        </span>
      )}
    </th>
  );
}

function Td({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <td className={className}>{children}</td>;
}

/**
 * Celda calculada (read-only) de una fila. El número visible se oculta al lector
 * (`aria-hidden`) y se expone una etiqueta semántica `label: valor` vía `.sr-only`
 * para que sea legible sin contexto visual de la columna.
 */
function CalcTd({ label, value }: { label: string; value: string }) {
  return (
    <td className="calc">
      <span aria-hidden="true">{value}</span>
      <span className="sr-only">
        {label}: {value}
      </span>
    </td>
  );
}

/**
 * Celda READONLY de un sub-ítem (Caja Padre): cajas/uds-caja/kg/cbm van en la
 * fila LÍDER, así que en el hijo se muestran apagadas (rayado diagonal, fuera de
 * tab) con un title bilingüe explicando que se editan en la fila líder.
 */
function CellOff({
  decimals = 3,
  value,
  ariaLabel,
  title,
}: {
  value: string;
  ariaLabel?: string;
  title?: string;
  decimals?: number;
}) {
  return (
    <input
      className="pl-cell num off"
      value={value.trim() === "" ? "" : packingNumber(Number(value.replace(",", ".")), decimals)}
      readOnly
      tabIndex={-1}
      aria-label={ariaLabel}
      aria-readonly="true"
      title={title}
    />
  );
}

function CellInput({
  value,
  onChange,
  ariaLabel,
  mono = false,
  num = false,
  decimals = 3,
  minimumDecimals = 0,
  zh = false,
}: {
  value: string;
  onChange: (v: string) => void;
  ariaLabel?: string;
  mono?: boolean;
  num?: boolean;
  decimals?: number;
  minimumDecimals?: number;
  zh?: boolean;
}) {
  const cls = ["pl-cell", mono && "mono", num && "num", zh && "zh"]
    .filter(Boolean)
    .join(" ");
  return (
    <>
    {num && <span className="pl-print-product-name pl-print-number">{value.trim() === "" ? "" : packingNumber(Number(value.replace(",", ".")), decimals, minimumDecimals)}</span>}
    <input
      className={num ? `${cls} no-print` : cls}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={ariaLabel}
      inputMode={num ? "decimal" : undefined}
      lang={zh ? "zh-CN" : undefined}
    />
    </>
  );
}
