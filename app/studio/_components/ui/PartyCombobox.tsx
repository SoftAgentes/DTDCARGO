"use client";

/**
 * SDD-0739 · PartyCombobox — selector de cliente o proveedor.
 *
 * Reutiliza la mecánica de ClientCombobox (SDD-0108): búsqueda debounced
 * mientras se escribe, listbox WAI-ARIA con navegación ↑/↓/Home/End/Enter/Esc,
 * click afuera cierra, placement hacia arriba si no hay espacio y solo tokens
 * `var(--*)`.
 *
 * Diferencia: consulta EN PARALELO `searchClientsAction` y
 * `searchSuppliersAction` y muestra un panel de 2 columnas (Clientes |
 * Proveedores) con badge de tipo a la derecha (Cliente o tipo de proveedor).
 * La selección es excluyente: el caller recibe un solo PartyHit (cliente O
 * proveedor), nunca los dos.
 */

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  searchClientsAction,
  type ClientSearchHit,
} from "@/lib/studio/client-search-action";
import {
  searchSuppliersAction,
  type SupplierSearchHit,
} from "@/lib/studio/supplier-search-action";
import { supplierTypeLabel } from "@/lib/studio/treasury/types";

export type PartyHit =
  | { kind: "client"; client: ClientSearchHit }
  | { kind: "supplier"; supplier: SupplierSearchHit };

interface Props {
  /** Texto visible en el input (controlado por el caller). */
  value: string;
  /** Cambio de texto libre. */
  onManualChange: (text: string) => void;
  /** Cliente o proveedor elegido (excluyente). */
  onSelect: (hit: PartyHit) => void;
  /** id del input (para el <label htmlFor>). */
  id: string;
  name?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
}

const DEBOUNCE_MS = 300;
const ESTIMATED_LISTBOX_HEIGHT = 300;
const SEARCH_LIMIT = 5;
type ListboxDirection = "down" | "up";

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    !!window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

type FlatOption =
  | { kind: "client"; client: ClientSearchHit; index: number }
  | { kind: "supplier"; supplier: SupplierSearchHit; index: number };

export function PartyCombobox({
  value,
  onManualChange,
  onSelect,
  id,
  name,
  placeholder = "Código, nombre o documento…",
  required,
  disabled,
  ariaLabel,
}: Props) {
  const [open, setOpen] = useState(false);
  const [clients, setClients] = useState<ClientSearchHit[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierSearchHit[]>([]);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [direction, setDirection] = useState<ListboxDirection>("down");

  const listboxId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const reqRef = useRef(0);

  const runSearch = useCallback(async (term: string) => {
    const trimmed = term.trim();
    if (trimmed.length < 2) {
      setClients([]);
      setSuppliers([]);
      setSearched(false);
      setLoading(false);
      setActive(-1);
      return;
    }
    const myReq = ++reqRef.current;
    setLoading(true);
    const [clientRes, supplierRes] = await Promise.all([
      searchClientsAction(trimmed).catch(() => ({ hits: [] as ClientSearchHit[] })),
      searchSuppliersAction(trimmed).catch(() => ({ hits: [] as SupplierSearchHit[] })),
    ]);
    if (myReq !== reqRef.current) return;
    const nextClients = (clientRes.hits ?? []).slice(0, SEARCH_LIMIT);
    const nextSuppliers = (supplierRes.hits ?? []).slice(0, SEARCH_LIMIT);
    setClients(nextClients);
    setSuppliers(nextSuppliers);
    setActive(nextClients.length + nextSuppliers.length > 0 ? 0 : -1);
    setSearched(true);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      void runSearch(value);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value, open, runSearch]);

  useEffect(() => {
    if (!open) return;
    function onDocClick(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const flatOptions: FlatOption[] = [
    ...clients.map((client, index) => ({ kind: "client" as const, client, index })),
    ...suppliers.map((supplier, index) => ({
      kind: "supplier" as const,
      supplier,
      index: clients.length + index,
    })),
  ];

  const choose = useCallback(
    (option: FlatOption) => {
      if (option.kind === "client") onSelect({ kind: "client", client: option.client });
      else onSelect({ kind: "supplier", supplier: option.supplier });
      setOpen(false);
      setActive(-1);
      inputRef.current?.focus();
    },
    [onSelect],
  );

  const updateDirection = useCallback(() => {
    const root = rootRef.current;
    if (!root || typeof window === "undefined") return;
    const rect = root.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    setDirection(
      spaceBelow < ESTIMATED_LISTBOX_HEIGHT && spaceAbove > spaceBelow ? "up" : "down",
    );
  }, []);

  const handleChange = (text: string) => {
    onManualChange(text);
    if (!open) setOpen(true);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    const total = flatOptions.length;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (total === 0) return;
      setActive((index) => (index + 1) % total);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setActive(total > 0 ? total - 1 : -1);
        return;
      }
      if (total === 0) return;
      setActive((index) => (index <= 0 ? total - 1 : index - 1));
    } else if (event.key === "Home") {
      if (open && total > 0) {
        event.preventDefault();
        setActive(0);
      }
    } else if (event.key === "End") {
      if (open && total > 0) {
        event.preventDefault();
        setActive(total - 1);
      }
    } else if (event.key === "Enter") {
      if (open && active >= 0 && active < total) {
        event.preventDefault();
        choose(flatOptions[active]);
      }
    } else if (event.key === "Escape") {
      if (open) {
        event.preventDefault();
        setOpen(false);
        setActive(-1);
      }
    }
  };

  const hasContent = loading || searched || flatOptions.length > 0;
  const showDropdown = open && value.trim().length >= 2 && hasContent;
  const reduced = prefersReducedMotion();

  useEffect(() => {
    if (!showDropdown) return;
    updateDirection();
    window.addEventListener("resize", updateDirection);
    window.addEventListener("scroll", updateDirection, true);
    return () => {
      window.removeEventListener("resize", updateDirection);
      window.removeEventListener("scroll", updateDirection, true);
    };
  }, [showDropdown, updateDirection]);

  const optionId = (flatIndex: number) => `${listboxId}-opt-${flatIndex}`;

  const renderClientOption = (hit: ClientSearchHit, flatIndex: number) => {
    const isActive = flatIndex === active;
    const doc = hit.rif ?? "Sin documento";
    return (
      <div
        key={`client-${hit.id}`}
        id={optionId(flatIndex)}
        role="option"
        aria-selected={isActive}
        onMouseEnter={() => setActive(flatIndex)}
        onMouseDown={(event) => {
          event.preventDefault();
          choose({ kind: "client", client: hit, index: flatIndex });
        }}
        style={{
          padding: "7px 8px",
          borderRadius: "var(--r-sm)",
          cursor: "pointer",
          background: isActive ? "color-mix(in srgb, var(--ink) 8%, transparent)" : "transparent",
          display: "flex",
          flexDirection: "column",
          gap: 2,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ font: "700 12px/1 var(--f-mono)", color: "var(--ink)" }}>
            {hit.markbox}
          </span>
          <span style={{ font: "600 10.5px/1 var(--f-mono)", color: "var(--ink-soft)" }}>
            {doc}
          </span>
          <span
            className="studio-badge"
            style={{
              marginLeft: "auto",
              font: "700 10px/1 var(--f-sans)",
              color: "var(--ink-soft)",
              padding: "2px 6px",
              border: "1px solid var(--border)",
              borderRadius: "var(--r-sm)",
            }}
          >
            Cliente
          </span>
        </div>
        <span style={{ font: "500 11.5px/1.3 var(--f-sans)", color: "var(--ink-soft)" }}>
          {hit.name}
        </span>
      </div>
    );
  };

  const renderSupplierOption = (hit: SupplierSearchHit, flatIndex: number) => {
    const isActive = flatIndex === active;
    const tipo = hit.type === "otro" && hit.country.toUpperCase() === "VE"
      ? "Proveedor nacional"
      : supplierTypeLabel(hit.type, hit.country);
    return (
      <div
        key={`supplier-${hit.id}`}
        id={optionId(flatIndex)}
        role="option"
        aria-selected={isActive}
        onMouseEnter={() => setActive(flatIndex)}
        onMouseDown={(event) => {
          event.preventDefault();
          choose({ kind: "supplier", supplier: hit, index: flatIndex });
        }}
        style={{
          padding: "7px 8px",
          borderRadius: "var(--r-sm)",
          cursor: "pointer",
          background: isActive ? "color-mix(in srgb, var(--ink) 8%, transparent)" : "transparent",
          display: "flex",
          flexDirection: "column",
          gap: 2,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ font: "700 12px/1 var(--f-mono)", color: "var(--ink)" }}>
            {hit.supplier_code}
          </span>
          <span
            className="studio-badge"
            style={{
              marginLeft: "auto",
              font: "700 10px/1 var(--f-sans)",
              color: "var(--ink-soft)",
              padding: "2px 6px",
              border: "1px solid var(--border)",
              borderRadius: "var(--r-sm)",
            }}
          >
            {tipo}
          </span>
        </div>
        <span style={{ font: "500 11.5px/1.3 var(--f-sans)", color: "var(--ink-soft)" }}>
          {hit.name}
          {hit.name_cn ? ` · ${hit.name_cn}` : ""}
        </span>
      </div>
    );
  };

  return (
    <div ref={rootRef} style={{ position: "relative" }}>
      <input
        ref={inputRef}
        id={id}
        name={name}
        type="text"
        className="studio-input"
        value={value}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        autoComplete="off"
        role="combobox"
        aria-expanded={showDropdown}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-label={ariaLabel}
        aria-activedescendant={
          showDropdown && active >= 0 ? optionId(active) : undefined
        }
        onChange={(event) => handleChange(event.target.value)}
        onFocus={() => {
          if (value.trim().length >= 2) setOpen(true);
        }}
        onKeyDown={handleKeyDown}
      />

      {showDropdown && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Clientes y proveedores coincidentes"
          data-placement={direction}
          style={{
            position: "absolute",
            top: direction === "down" ? "calc(100% + 4px)" : undefined,
            bottom: direction === "up" ? "calc(100% + 4px)" : undefined,
            left: 0,
            right: 0,
            zIndex: 50,
            maxHeight: 300,
            overflowY: "auto",
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--r-md)",
            boxShadow: "var(--shadow-pop)",
            transition: reduced ? "none" : "opacity 0.12s ease",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: 0,
            padding: 4,
          }}
        >
          {loading && flatOptions.length === 0 && (
            <div
              role="presentation"
              style={{
                padding: "10px 12px",
                font: "500 12px/1.3 var(--f-sans)",
                color: "var(--ink-soft)",
                gridColumn: "1 / -1",
              }}
            >
              Buscando…
            </div>
          )}

          {!loading && searched && flatOptions.length === 0 && (
            <div
              role="presentation"
              style={{
                padding: "10px 12px",
                font: "500 12px/1.4 var(--f-sans)",
                color: "var(--ink-soft)",
                gridColumn: "1 / -1",
              }}
            >
              Sin coincidencias.
            </div>
          )}

          {flatOptions.length > 0 && (
            <>
              <div role="group" aria-label="Clientes" style={{ minWidth: 0 }}>
                <div
                  role="presentation"
                  style={{
                    padding: "5px 8px",
                    font: "700 10px/1 var(--f-sans)",
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                    color: "var(--ink-soft)",
                  }}
                >
                  Clientes
                </div>
                {clients.map((hit, index) => renderClientOption(hit, index))}
                {clients.length === 0 && !loading && (
                  <div
                    role="presentation"
                    style={{ padding: "6px 8px", font: "500 11px/1.3 var(--f-sans)", color: "var(--ink-soft)" }}
                  >
                    Sin clientes.
                  </div>
                )}
              </div>
              <div role="group" aria-label="Proveedores" style={{ minWidth: 0 }}>
                <div
                  role="presentation"
                  style={{
                    padding: "5px 8px",
                    font: "700 10px/1 var(--f-sans)",
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                    color: "var(--ink-soft)",
                  }}
                >
                  Proveedores
                </div>
                {suppliers.map((hit, index) => renderSupplierOption(hit, clients.length + index))}
                {suppliers.length === 0 && !loading && (
                  <div
                    role="presentation"
                    style={{ padding: "6px 8px", font: "500 11px/1.3 var(--f-sans)", color: "var(--ink-soft)" }}
                  >
                    Sin proveedores.
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
