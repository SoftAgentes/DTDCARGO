import { createRoot } from "react-dom/client";
import { useState } from "react";
import "../../app/studio/tokens.css";
import "../../app/studio/studio.css";
import { DashboardEditorDrawer } from "../../app/studio/(app)/dashboard/_components/DashboardEditorDrawer";
import { LeadDrawer } from "../../app/studio/(app)/crm/_components/LeadDrawer";
import { ConvertLeadDrawer } from "../../app/studio/(app)/crm/_components/ConvertLeadDrawer";
import { TarjetaFichaDrawer } from "../../app/studio/(app)/crm/_components/TarjetaFichaDrawer";
import { KPI_CATALOG, WIDGET_CATALOG } from "../../lib/studio/dashboard/dashboard-catalog";

function Fixture() {
  const [open, setOpen] = useState("");
  const [config, setConfig] = useState({ kpis: ["activeClients", "onTime"], widgets: [WIDGET_CATALOG[0].id], chartPeriod: "1A" as const });
  const [result, setResult] = useState("");
  const params = new URLSearchParams(location.search);
  const long = params.has("long");
  const name = long ? "Nombre ficticio extenso ".repeat(8) : "Prueba";
  const close = () => setOpen("");
  const record = () => setResult("Cambio automático aplicado");
  return <>
    {["Dashboard", "Lead", "Convert", "Tarjeta"].map(kind => <button type="button" key={kind} onClick={() => setOpen(kind)}>Abrir {kind}</button>)}
    <output>{result}</output>
    <DashboardEditorDrawer open={open === "Dashboard"} onClose={close} config={config}
      accessibleKpis={KPI_CATALOG.filter(k => !k.oculto && k.module !== "nomina")}
      accessibleWidgets={WIDGET_CATALOG.filter(w => w.module !== "nomina").map(w => long ? {...w, label: name, desc: name} : w)}
      onToggleKpi={id => { setConfig(c => ({...c, kpis: c.kpis.includes(id) ? c.kpis.filter(k => k !== id) : [...c.kpis, id]})); record(); }}
      onMoveKpi={(from, to) => {setConfig(c => {const kpis = [...c.kpis];const [item] = kpis.splice(from, 1);kpis.splice(to, 0, item);return {...c,kpis};});record();}}
      onToggleWidget={id => {setConfig(c => ({...c, widgets: c.widgets.includes(id) ? c.widgets.filter(w => w !== id) : [...c.widgets,id]}));record();}}
      onReset={() => {setConfig({kpis:[],widgets:[],chartPeriod:"1A"});setResult("Restaurado");}} />
    {open === "Lead" && <LeadDrawer lead={{id:42,name,ownerId:1}} asesores={[{id:1,label:"Asesor ficticio",count:1,pct:50},{id:2,label:name,count:1,pct:50}]} staleOps={[]} onClose={close} onDone={setResult} />}
    {open === "Convert" && <ConvertLeadDrawer lead={{id:42,name}} onClose={close} onConverted={() => {setResult("Convertido");close();}} />}
    {open === "Tarjeta" && <TarjetaFichaDrawer tarjetaId="ficticia" etapas={[]} canEdit={!params.has("readonly")} onClose={close} onCambio={() => setResult("Ficha actualizada")} />}
  </>;
}
createRoot(document.getElementById("root")!).render(<Fixture />);
