/**
 * Encabezado de Almacén China (SDD-0016, SDD-0682): título, descripción y
 * acciones. Lo comparten las dos vistas («En almacén» y «En camino»).
 *
 * En «En camino» no hay recepciones que crear, así que solo queda el selector
 * de idioma.
 */

import { EncabezadoPagina } from "@/app/studio/_components/ui/EncabezadoPagina";
import { t, type Locale } from "@/lib/i18n";
import { HeaderActions } from "./HeaderActions";
import { LangToggle } from "./LangToggle";

export function EncabezadoCn({
  locale,
  conAcciones = true,
}: {
  locale: Locale;
  conAcciones?: boolean;
}) {
  // El sufijo 中国 va siempre como guiño visual del design canónico.
  const titlePrefix = t(locale, "warehouse_cn.page.title_prefix");
  const description = t(locale, "warehouse_cn.page.description_template", {
    hubs: t(locale, "warehouse_cn.page.hubs_label"),
  });

  return (
    <EncabezadoPagina
      eyebrow={t(locale, "warehouse_cn.page.eyebrow")}
      titulo={<>
          {titlePrefix} ·{" "}
          <span style={{ fontFamily: '"Noto Sans SC", var(--f-sans)', color: "var(--ink-soft)" }}>
            中国
          </span>
      </>}
      subtitulo={description}
      acciones={conAcciones ? <HeaderActions /> : <LangToggle />}
    />
  );
}
