"use client";

import { useEffect, useId, useRef, useState } from "react";
import { computeDocumentTotals, confirmationIssues, sameDocumentCargo, type DocumentDraft, type DocumentProduct, type CartonGroup, type DocumentIssue, type DocumentSource } from "@/lib/shared/document-import";
import { documentText, type DocumentLocale } from "./document-client";
import { fmtNumero } from "@/lib/shared/cifras";
import s from "./document-import.module.css";

/**
 * Cifras del documento: en español, el formateador único (`1.234,5`); zh y en
 * conservan el formato de su idioma (SDD-0687, decisión 10 A).
 */
function documentNumber(locale: DocumentLocale, n: number, min: number, max: number): string {
  if (locale === "es") return fmtNumero(n, { min, max });
  return new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en-US", { minimumFractionDigits: min, maximumFractionDigits: max }).format(n);
}

export function documentIssueLabel(issue: DocumentIssue, locale: DocumentLocale): string {
  const t = (zh: string, es: string, en: string) => documentText(locale, zh, es, en);
  const known: Record<string, string> = {
    products_missing:t("添加至少一个产品。","Agrega al menos un producto.","Add at least one product."), groups_missing:t("说明产品装在哪些箱内。","Indica en qué cajas están los productos.","Assign products to carton groups."), contact_missing:t("填写供应商联系方式。","Completa un contacto del proveedor.","Add a supplier contact."), name_missing:t("填写产品名称。","Completa el nombre del producto.","Enter the product name."), quantity_missing:t("填写产品总数量。","Completa la cantidad total del producto.","Enter the total product quantity."), price_missing:t("填写单价。","Completa el precio unitario.","Enter the unit price."), currency_missing:t("确认价格币种。","Confirma la moneda del precio.","Confirm the price currency."), allocation_mismatch:t("各箱组内数量之和必须等于产品总数量。","La suma asignada a cajas debe coincidir con la cantidad del producto.","Quantities assigned to carton groups must match the product total."), cartons_missing:t("填写本组箱数。","Completa la cantidad de cajas del grupo.","Enter the group carton count."), grossWeightKg_missing:t("填写本组总毛重（kg）。","Completa el peso bruto TOTAL del grupo (kg).","Enter the TOTAL group gross weight (kg)."), cbm_missing:t("填写本组总体积（m³）。","Completa el CBM TOTAL del grupo.","Enter the TOTAL group volume (m³)."), contents_missing:t("为每个箱组分配产品及数量。","Asigna productos y cantidades a cada grupo.","Assign products and quantities to each carton group."), multiple_currencies:t("保留原币种；最终文件需使用同一币种。请核对价格。","Se conservan las monedas originales; el documento final requiere una sola. Revisa los precios.","Original currencies are preserved; the final document needs one currency. Review prices."), unsupported_currency:t("最终文件支持 USD、RMB 或 EUR。请核对原币种。","El documento final admite USD, RMB o EUR. Revisa la moneda original.","The final document supports USD, RMB or EUR. Review the original currency."), unit_review:t("保留原计量单位。提交前确认是否为件数。","Se conserva la unidad original. Confirma que expresa unidades antes de enviar.","Original units are preserved. Confirm they represent pieces before submitting."), source_conflict:t("文件之间存在不同数据。核对该字段后标记已审核。","Hay diferencias entre documentos. Revisa el campo y marca la incidencia como revisada.","Documents contain different values. Review the field and acknowledge the issue."), declared_total_mismatch:t("申报总计与箱组不一致。请核对两者。","El total declarado no coincide con los grupos. Revisa ambos.","Declared totals differ from carton groups. Review both."), declared_amount_mismatch:t("申报金额与产品金额不一致。请核对费用或折扣。","El importe declarado difiere de los productos. Revisa cargos o descuentos.","Declared amount differs from products. Review charges or discounts.")
  };
  if(issue.code==="packing_pattern_unknown")return t("确认产品在各箱内的实际分配，并填写箱组。","Confirma cómo se distribuyen los productos en las cajas y completa sus grupos.","Confirm how products are packed in the cartons and complete their groups.");
  if(issue.code==="ai_review_required")return t("核对文件提取的数据后，标记已审核。","Revisa los datos extraídos y marca la lectura como revisada.","Check the extracted data, then mark the extraction as reviewed.");
  if(issue.code==="unequal_carton_contents")return t("这些箱子内的数量无法平均分配。请将装箱内容不同的箱子拆成不同箱组。","Las unidades no se reparten por igual entre estas cajas. Separa las cajas con distinto contenido.","Units are not distributed equally among these cartons. Separate cartons with different contents.");
  if(issue.code==="contents_conflict")return t("文件中的装箱内容不一致。请核对每个箱组内的产品和数量。","Los documentos difieren en el contenido de las cajas. Revisa los productos y las cantidades de cada grupo.","The documents disagree on carton contents. Check the products and quantities in each group.");
  if(issue.code==="ambiguous_product")return t("多个产品可能是同一项。请核对名称和编码，避免重复数量。","Hay productos que podrían ser el mismo. Revisa sus nombres y códigos para evitar duplicar cantidades.","Some products may refer to the same item. Review their names and codes to avoid duplicate quantities.");
  return known[issue.code] ?? t("提取的数据需要人工审核。","Este dato extraído requiere revisión.","This extracted value needs review.");
}
export function documentIssueLocation(issue:Pick<DocumentIssue,"path">,draft:DocumentDraft,locale:DocumentLocale):string {
  const group=draft.groups.find(group=>issue.path==="groups."+group.id||issue.path.startsWith("groups."+group.id+"."));
  if(group)return documentText(locale,"箱组","Grupo de cajas","Carton group")+" · "+(group.label||String(draft.groups.indexOf(group)+1));
  const product=draft.products.find(product=>issue.path==="products."+product.id||issue.path.startsWith("products."+product.id+"."));
  if(product)return (locale==="zh"?product.nameZh||product.name:product.name||product.nameZh)||documentText(locale,"产品","Producto","Product");
  return issue.path.startsWith("supplier")?documentText(locale,"供应商资料","Datos del proveedor","Supplier details"):issue.path.startsWith("declaredTotals")?documentText(locale,"文件总计","Totales del documento","Document totals"):documentText(locale,"文件核对","Revisión del documento","Document review");
}
function NumericField({ value, onChange, disabled, placeholder }: { value: number | null; onChange: (value:string)=>void; disabled:boolean; placeholder:string }) {
  const [raw,setRaw]=useState(String(value??""));
  const [previous,setPrevious]=useState(value);
  if(value!==previous){setPrevious(value);const parsed=raw.trim()?Number(raw.replace(",",".")):null;if(parsed!==value)setRaw(String(value??""));}
  return <input value={raw} onChange={event=>{setRaw(event.target.value);onChange(event.target.value);}} inputMode="decimal" placeholder={placeholder} disabled={disabled}/>;
}

function SourceEvidence({source,draft,locale}:{source:DocumentSource;draft:DocumentDraft;locale:DocumentLocale}) {
  const [page,setPage]=useState(0), size=40;
  const currentPage=Math.min(page,Math.max(0,Math.ceil(source.locations.length/size)-1));
  const t=(zh:string,es:string,en:string)=>documentText(locale,zh,es,en);
  const labels:Record<string,string>={name:t("产品","Producto","Product"),nameZh:t("中文品名","Nombre chino","Chinese name"),quantity:t("数量","Cantidad","Quantity"),unitPrice:t("单价","Precio unitario","Unit price"),grossWeightKg:t("毛重","Peso bruto","Gross weight"),netWeightKg:t("净重","Peso neto","Net weight"),cbm:"CBM",cartons:t("箱数","Cajas","Cartons"),currency:t("币种","Moneda","Currency")};
  return <section className={s.stack}><h4>{source.fileName}</h4>
    {source.locations.slice(currentPage*size,(currentPage+1)*size).map((location,index)=>{
      const decision=draft.fieldDecisions?.find(d=>d.path===location.path);
      const selected=decision?.origin==="source"&&decision.references.some(r=>r.sourceId===source.id&&r.evidenceId===location.evidenceId);
      return <div className={s.notice} key={location.evidenceId??`${currentPage}-${index}`}>
        <p><strong>{documentIssueLocation({path:location.path},draft,locale)}</strong> · {labels[location.path.split(".").at(-1)??""]??t("文件数据","Dato del documento","Document field")}</p>
        <p>{Object.hasOwn(location,"observedValue")?String(location.observedValue??t("未声明","Sin declarar","Not declared")):t("原始引用，未记录数值。","Referencia original; valor observado no registrado.","Original reference; observed value was not recorded.")}</p>
        <p className={s.muted}>{[location.sheet,location.cell,location.page?t("页 ","Página ","Page ")+location.page:null].filter(Boolean).join(" · ")} · {selected?t("已选来源","Fuente seleccionada","Selected source"):decision?.origin==="manual"?t("保留手动修正","Se conserva tu corrección manual","Your manual correction is preserved"):t("待核对的来源","Fuente para comparar","Source for comparison")}</p>
      </div>;
    })}
    {source.locations.length>size&&<div className={s.actions}><button type="button" className="btn btn-ghost" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>{t("上一页","Referencias anteriores","Previous references")}</button><span>{currentPage*size+1}–{Math.min((currentPage+1)*size,source.locations.length)} / {source.locations.length}</span><button type="button" className="btn btn-ghost" disabled={(currentPage+1)*size>=source.locations.length} onClick={()=>setPage(currentPage+1)}>{t("下一页","Siguientes referencias","Next references")}</button></div>}
  </section>;
}

export function DocumentSummary({draft,locale="es",revision,confirmed,shippingMark}:{draft:DocumentDraft;locale?:DocumentLocale;revision?:number;confirmed?:boolean;shippingMark?:string}) {
  const t=(zh:string,es:string,en:string)=>documentText(locale,zh,es,en);
  const totals=computeDocumentTotals(draft);
  const format=(value:number|null)=>value===null?t("待补充","Pendiente","Pending"):documentNumber(locale,value,0,4);
  return <section className={[s.card,s.stack].join(" ")} aria-label={t("汇总","Resumen de mercancía","Goods summary")}><h2>{t("货物汇总","Resumen de mercancía","Goods summary")}</h2>{shippingMark&&<p><strong>Shipping Mark</strong><br/>{shippingMark}</p>}{revision!==undefined&&<p className={s.muted}>{t("修订版","Revisión","Revision")} {revision} · {confirmed?t("已确认","Confirmado","Confirmed"):t("草稿","Borrador","Draft")}</p>}<dl className={s.summaryList}><div><dt>{t("箱数","Cajas","Cartons")}</dt><dd>{format(totals.cartons)}</dd></div><div><dt>{t("数量","Cantidad","Quantity")}</dt><dd>{totals.quantitiesByUnit?Object.entries(totals.quantitiesByUnit).map(([unit,n])=>`${format(n)} ${unit}`).join(" · "):format(totals.quantity)}</dd></div><div><dt>{t("总毛重","Peso bruto total","Total gross weight")}</dt><dd>{format(totals.grossWeightKg)} kg</dd></div>{totals.netWeightKg!==undefined&&<div><dt>{t("总净重","Peso neto total","Total net weight")}</dt><dd>{format(totals.netWeightKg??null)} kg</dd></div>}<div><dt>{t("总体积","CBM total","Total CBM")}</dt><dd>{format(totals.cbm)} m³</dd></div><div><dt>{t("商品金额","Valor de mercancía","Goods value")}</dt><dd>{Object.entries(totals.amounts).map(([currency,n])=>currency+" "+documentNumber(locale,n,2,2)).join(" · ")||t("待补充","Pendiente","Pending")}</dd></div></dl><p className={s.muted}>{t("运费不包含在商品金额内。","El transporte se calcula por separado.","Transport is calculated separately.")}</p></section>;
}

export function DocumentEditor({ draft, onChange, locale = "es", disabled = false, readOnly = false, shippingMark, revision, confirmed = false, section="all", hideSummary=false,hidePrint=false,onProductEditingChange }: {
  draft: DocumentDraft; onChange?: (draft: DocumentDraft) => void; locale?: DocumentLocale; disabled?: boolean; readOnly?: boolean; shippingMark?: string; revision?: number; confirmed?: boolean;section?:"all"|"supplier"|"cargo";hideSummary?:boolean;hidePrint?:boolean;onProductEditingChange?:(editing:boolean)=>void;
}) {
  const t = (zh: string, es: string, en: string) => documentText(locale, zh, es, en);
  const uid = useId();
  const [view, setView] = useState<"guided" | "standard">("guided");
  const [editing, setEditing] = useState<string | null>(null);
  useEffect(()=>{onProductEditingChange?.(editing!==null);},[editing,onProductEditingChange]);
  const [nameError, setNameError] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const acceptRef = useRef<HTMLButtonElement>(null);
  const [remove, setRemove] = useState<string | null>(null);
  const totals = computeDocumentTotals(draft);
  const issues = confirmationIssues(draft);
  // `confirmationIssues` ya descarta las marcadas como revisadas, así que la casilla
  // del panel de arriba jamás se veía marcada y no había forma de DESmarcar una.
  // Las revisadas se listan aparte, para poder volver sobre ellas.
  const revisadas = draft.issues.filter(i => i.resolved);
  const resolver = (id: string, resolved: boolean) => update({ issues: draft.issues.map(i => i.id === id ? { ...i, resolved } : i) });
  const pending = t("待补充", "Pendiente", "Pending");
  const format = (n: number | null, decimals = 4) => n === null ? pending : documentNumber(locale, n, 0, decimals);
  const money = (n: number | null, currency: string | null) => n === null || !currency ? pending : currency + " " + documentNumber(locale, n, 2, 2);
  const update = (patch: Partial<DocumentDraft>) => {
    const next = { ...draft, ...patch };
    if (!sameDocumentCargo(draft, next)) next.transportDeclarations = { battery: null, specialCargo: null };
    onChange?.(next);
  };
  const product = draft.products.find(p => p.id === editing);
  function setProduct(patch: Partial<DocumentProduct>) { update({ products: draft.products.map(p => p.id === editing ? { ...p, ...patch } : p) }); }
  function setGroup(id: string, patch: Partial<CartonGroup>) { update({ groups: draft.groups.map(g => g.id === id ? { ...g, ...patch } : g) }); }
  function openProduct(id: string) { setEditing(id); setNameError(false); requestAnimationFrame(() => nameInput.current?.focus()); }
  function addProduct() {
    const id = "product-" + crypto.randomUUID();
    update({ products:[...draft.products, { id, name:"",nameZh:"",code:"",brand:"",material:"",quantity:null,unitPrice:null,currency:draft.currency,unit:"pcs" }] });
    openProduct(id);
  }
  function acceptProduct() {
    if (product && !product.name.trim() && !product.nameZh.trim()) { setNameError(true); nameInput.current?.focus(); return; }
    setEditing(null); setNameError(false); requestAnimationFrame(() => acceptRef.current?.focus());
  }
  function numeric(value: string): number | null { if (!value.trim()) return null; const n = Number(value.replace(",", ".")); return Number.isFinite(n) && n >= 0 && n <= 1e12 ? n : null; }
  const field = (label: string, value: string | number | null, change: (v: string) => void, opts: { placeholder?: string; numeric?: boolean; wide?: boolean; maxLength?: number;type?:string } = {}) => <label className={[s.field, opts.wide ? s.wide : ""].join(" ")}><span>{label}</span>{opts.numeric?<NumericField value={value as number|null} onChange={change} placeholder={opts.placeholder??pending} disabled={disabled||readOnly}/>:<input type={opts.type??"text"} value={value ?? ""} onChange={e => change(e.target.value)} placeholder={opts.placeholder??""} maxLength={opts.maxLength ?? 200} disabled={disabled || readOnly}/>}</label>;
  const currencyField=(label:string,value:string|null,change:(value:string|null)=>void)=><label className={s.field}><span>{label}</span><select value={value??""} disabled={disabled||readOnly} onChange={event=>change(event.target.value||null)}><option value="">{pending}</option>{[...new Set(["USD","RMB","EUR",...(value?[value]:[])])].map(currency=><option key={currency}>{currency}</option>)}</select></label>;
  const productName = (p: DocumentProduct) => (locale === "zh" ? p.nameZh || p.name : p.name || p.nameZh) || pending;
  const totalView = <div className={s.totals} aria-label={t("总计","Totales","Totals")}><span><small>{t("箱数","Cajas","Cartons")}</small><strong>{format(totals.cartons)}</strong></span><span><small>{t("数量","Unidades","Units")}</small><strong>{format(totals.quantity)}</strong></span><span><small>{t("总毛重","Peso total","Total weight")}</small><strong>{format(totals.grossWeightKg)} kg</strong></span><span><small>{t("总体积","Volumen total","Total volume")}</small><strong>{format(totals.cbm)} m³</strong></span><span><small>{t("商品金额","Valor de mercancía","Goods value")}</small><strong>{Object.entries(totals.amounts).map(([c,n]) => money(n,c)).join(" · ") || pending}</strong></span></div>;
  const sheet = <section className={s.stack} aria-label={t("文件预览","Documento","Document")}>
    <h2>装箱单 · Factura / Packing List</h2><p>{confirmed ? t("已确认","Confirmado","Confirmed") : t("草稿 · 未确认","BORRADOR · sin confirmar","DRAFT · unconfirmed")} {revision !== undefined && " · " + t("修订版","Revisión","Revision") + " " + revision}</p>
    {shippingMark && <p><strong>Shipping Mark:</strong> {shippingMark}</p>}
    <p>{Object.values(draft.supplier).filter(Boolean).join(" · ") || pending}</p><p>{draft.docDate ?? pending} · {draft.currency ?? pending}</p>
    {draft.products.map(p => <div key={p.id} className={s.line}><div><strong>{productName(p)}</strong><small>{p.code} {p.brand && " · " + p.brand}</small>{p.nameZh && p.name && <small lang="zh-CN">{locale === "zh" ? p.name : p.nameZh}</small>}<small>{p.material}</small></div><span>{format(p.quantity)} {p.unit}</span><span data-unit-price>{p.currency ?? draft.currency} {format(p.unitPrice, 12)}</span><strong>{money(p.quantity === null || p.unitPrice === null ? null : p.quantity * p.unitPrice, p.currency ?? draft.currency)}</strong>{!readOnly&&section!=="supplier"?<button type="button" className="btn btn-ghost" disabled={disabled} aria-label={t("编辑","Editar","Edit")+" "+productName(p)} onClick={()=>{setView("guided");openProduct(p.id);}}>{t("编辑","Editar","Edit")}</button>:<span/>}</div>)}
    {draft.groups.map((g,i) => <div key={g.id} className={s.group}><strong>{g.label || t("箱组","Grupo","Group") + " " + (i+1)}</strong><p>{format(g.cartons)} {t("箱","cajas","cartons")} · {format(g.grossWeightKg)} kg · {format(g.cbm)} m³</p>{g.netWeightKg!==undefined&&<p>{t("总净重","Peso neto total","Total net weight")}: {format(g.netWeightKg??null)} kg</p>}{g.items.map(item => <p key={item.productId}>{productName(draft.products.find(p => p.id === item.productId)!)}: {format(item.quantity)}</p>)}</div>)}{totalView}
  </section>;
  if (readOnly) return <div className={s.root}>{sheet}</div>;
  return <div className={[s.root, s.stack, view === "standard" ? s.standard : ""].join(" ")} lang={locale === "zh" ? "zh-CN" : locale}>
    <div className={s.noPrint}>
      <div className={s.bar}><div className={s.tabs} aria-label={t("填写方式","Vista de edición","Editing view")}><button type="button" className="btn btn-ghost" aria-pressed={view === "guided"} onClick={() => setView("guided")}>{t("引导填写","Llenado guiado","Guided entry")}</button><button type="button" className="btn btn-ghost" aria-pressed={view === "standard"} disabled={editing!==null} onClick={() => setView("standard")}>{t("标准格式","Formato estándar","Standard format")}</button></div>{shippingMark && <p><strong>Shipping Mark</strong> {shippingMark}</p>}</div>
      <div className={s.stack}>
        {view==="guided"&&<>
        {section!=="cargo"&&<section className={[s.card,s.stack].join(" ")}><h3>{t("供应商与币种","Proveedor y moneda","Supplier and currency")}</h3><div className={s.fields}>
          {field(t("公司名称","Empresa","Company"),draft.supplier.company,v => update({supplier:{...draft.supplier,company:v}}),{placeholder:t("例如：供应商名称","Ej.: nombre del proveedor","E.g. supplier name")})}
          {field("WeChat",draft.supplier.wechat,v => update({supplier:{...draft.supplier,wechat:v}}),{placeholder:t("例如：微信号","Ej.: ID de WeChat","E.g. WeChat ID")})}
          {field(t("电子邮箱","Correo","Email"),draft.supplier.email,v => update({supplier:{...draft.supplier,email:v}}))}
          {currencyField(t("文件币种","Moneda del documento","Document currency"),draft.currency,v => update({currency:v}))}
          {field(t("日期（YYYY-MM-DD）","Fecha (AAAA-MM-DD)","Date (YYYY-MM-DD)"),draft.docDate,v => update({docDate:v || null}),{type:"date",maxLength:10})}
        </div><details><summary>{t("联系与地址详情","Contacto y dirección","Contact and address details")}</summary><div className={s.fields}>{(["contact","phone","address","city"] as const).map((key,i) => <div key={key}>{field([t("联系人","Contacto","Contact"),t("电话","Teléfono","Phone"),t("地址","Dirección","Address"),t("城市","Ciudad","City")][i], draft.supplier[key],v => update({supplier:{...draft.supplier,[key]:v}}))}</div>)}</div></details></section>}
        {section!=="supplier"&&<>
        <section className={[s.card,s.stack].join(" ")}><div className={s.bar}><h3>{t("产品","Productos","Products")}</h3><span className={s.muted}>{t("保留原币种与计量单位","Monedas y unidades originales","Original currencies and units")}</span></div>
          <div><div className={[s.line,s.lineHead].join(" ")} aria-hidden="true"><span>{t("产品 / 编码","Producto / Código","Product / Code")}</span><span>{t("总数量","Cantidad total","Total quantity")}</span><span>{t("单价","P. unitario","Unit price")}</span><span>{t("金额","Importe","Amount")}</span><span/></div>
          {draft.products.filter(p => p.id !== editing).map(p => <div key={p.id} className={s.line}><div><strong>{productName(p)}</strong><small>{t("编码","Código","Code")}: {p.code || "—"}</small></div><span>{format(p.quantity)} {p.unit}</span><span data-unit-price>{p.currency ?? draft.currency ?? pending} {format(p.unitPrice,12)}</span><strong>{money(p.quantity === null || p.unitPrice === null ? null : p.quantity * p.unitPrice,p.currency ?? draft.currency)}</strong><div className={s.actions}><button type="button" className="btn btn-ghost" disabled={disabled || editing !== null} onClick={() => openProduct(p.id)} aria-label={t("编辑","Editar","Edit") + " " + productName(p)}>{t("编辑","Editar","Edit")}</button><button type="button" className="btn btn-ghost" disabled={disabled} onClick={() => setRemove(p.id)} aria-label={t("移除","Quitar","Remove") + " " + productName(p)}>{t("移除","Quitar","Remove")}</button></div></div>)}
          {!draft.products.length && <p className={s.muted}>{t("上传文件或添加第一个产品。","Importa un documento o agrega el primer producto.","Import a document or add the first product.")}</p>}</div>
          {remove && <div className={s.notice} role="alert"><p>{t("移除此产品也会移除箱组中的对应数量。","Quitar este producto elimina también su asignación a las cajas.","Removing this product also removes its carton assignments.")}</p><div className={s.actions}><button type="button" className="btn btn-ghost" onClick={() => { update({products:draft.products.filter(p => p.id !== remove),groups:draft.groups.map(g => ({...g,items:g.items.filter(i => i.productId !== remove)}))});if(editing===remove)setEditing(null);setRemove(null); }}>{t("确认移除","Confirmar eliminación","Confirm removal")}</button><button type="button" className="btn btn-ghost" onClick={() => setRemove(null)}>{t("取消","Cancelar","Cancel")}</button></div></div>}
          {product && <div className={[s.editor,s.stack].join(" ")} onKeyDown={e => { if(e.key === "Enter" && e.target instanceof HTMLInputElement){e.preventDefault();acceptProduct();} }}><h4>{t("编辑产品","Editar producto","Edit product")}</h4><div className={s.fields}><label className={s.field}><span>{t("产品名称","Producto","Product")}</span><input ref={nameInput} value={locale === "zh" ? product.nameZh : product.name} placeholder={t("例如：玻璃杯","Ej.: vasos de vidrio","E.g. glass cups")} disabled={disabled} aria-invalid={nameError} aria-describedby={nameError ? uid + "-name-error" : undefined} onChange={e => {setProduct(locale === "zh" ? {nameZh:e.target.value} : {name:e.target.value});setNameError(false);}}/>{nameError && <span id={uid + "-name-error"}>{t("请输入产品名称。","Escribe el nombre del producto.","Enter the product name.")}</span>}</label>
          {field(t("产品编码","Código de producto","Product code"),product.code,v => setProduct({code:v}))}
          {field(t("产品总数量","Cantidad TOTAL del producto","TOTAL product quantity"),product.quantity,v => setProduct({quantity:numeric(v)}),{numeric:true})}
          {field(t("单价","Precio unitario","Unit price"),product.unitPrice,v => setProduct({unitPrice:numeric(v)}),{numeric:true})}
          {currencyField(t("原币种","Moneda original","Original currency"),product.currency,v => setProduct({currency:v}))}
          {field(t("计量单位","Unidad de medida","Unit of measure"),product.unit ?? "pcs",v => setProduct({unit:v}),{placeholder:"pcs"})}</div>
          <details><summary>{t("品牌、材料及另一语言","Marca, material y otro idioma","Brand, material and other language")}</summary><div className={s.fields}>{field(t("品牌","Marca","Brand"),product.brand,v => setProduct({brand:v}))}{field(t("材料","Material","Material"),product.material,v => setProduct({material:v}))}{field(locale === "zh" ? "Español / English" : "中文",locale === "zh" ? product.name : product.nameZh,v => setProduct(locale === "zh" ? {name:v} : {nameZh:v}))}</div></details><div className={s.actions}><button type="button" className="btn btn-primary" disabled={disabled} onClick={acceptProduct}>{t("保存产品","Guardar producto","Save product")}</button><button type="button" className="btn btn-ghost" disabled={disabled} onClick={() => setRemove(product.id)}>{t("移除产品","Quitar producto","Remove product")}</button></div></div>}
          <div><button ref={acceptRef} type="button" className="btn btn-ghost" onClick={addProduct} disabled={disabled || editing !== null}>{t("添加产品","Agregar producto","Add product")}</button>{editing && <p className={s.muted}>{t("先保存或移除当前产品。","Guarda o quita el producto actual para agregar otro.","Save or remove the current product before adding another.")}</p>}</div>
        </section>
        <section className={[s.card,s.stack].join(" ")}><h3>{t("箱组及分配","Cajas y distribución","Cartons and allocation")}</h3><p className={s.muted}>{t("箱数、重量和体积均为每组总计，不是每箱。每个产品的数量分配到实际箱组。","Cajas, peso y CBM son el TOTAL de cada grupo, no por caja. Distribuye la cantidad de cada producto entre sus grupos.","Cartons, weight and CBM are TOTALS for each group, not per carton. Allocate each product quantity to its groups.")}</p>
          {draft.groups.map((g,i) => <section key={g.id} className={[s.group,s.stack].join(" ")} aria-label={g.label || t("箱组","Grupo","Group") + " " + (i+1)}><div className={s.bar}><h4>{g.label || t("箱组","Grupo","Group") + " " + (i+1)}</h4><button type="button" className="btn btn-ghost" disabled={disabled} onClick={() => setGroup(g.id,{items:[]})}>{t("清除分配","Limpiar distribución","Clear allocation")}</button></div><div className={s.fields}>{field(t("箱组编号","Referencia del grupo","Group reference"),g.label,v => setGroup(g.id,{label:v}))}{field(t("箱数","Cajas","Cartons"),g.cartons,v => setGroup(g.id,{cartons:numeric(v) === null ? null : Math.floor(numeric(v)!)}),{numeric:true})}{field(t("总毛重（kg）","Peso bruto TOTAL (kg)","TOTAL gross weight (kg)"),g.grossWeightKg,v => setGroup(g.id,{grossWeightKg:numeric(v)}),{numeric:true})}{field(t("总净重（kg）","Peso neto TOTAL (kg)","TOTAL net weight (kg)"),g.netWeightKg??null,v => setGroup(g.id,{netWeightKg:numeric(v)}),{numeric:true})}{field(t("总体积（m³）","CBM TOTAL (m³)","TOTAL CBM (m³)"),g.cbm,v => setGroup(g.id,{cbm:numeric(v)}),{numeric:true})}</div>
          <div className={s.fields}>{draft.products.map(p => {const item=g.items.find(item => item.productId===p.id);return <div key={p.id}>{field(productName(p) + " · " + t("本组总数量","cantidad en este grupo","quantity in this group"),item?.quantity ?? null,v => setGroup(g.id,{items:v.trim() ? [...g.items.filter(item => item.productId!==p.id),{productId:p.id,quantity:numeric(v)}] : g.items.filter(item => item.productId!==p.id)}),{numeric:true})}</div>;})}</div><p className={s.muted}>{t("本组总计","Total del grupo","Group total")}: {format(g.cartons)} {t("箱","cajas","cartons")} · {g.items.reduce((sum,item) => sum+(item.quantity ?? 0),0)} {t("件","uds.","units")} · {format(g.grossWeightKg)} kg · {format(g.cbm)} m³</p><button type="button" className="btn btn-ghost" disabled={disabled} onClick={() => update({groups:draft.groups.filter(old => old.id!==g.id)})}>{t("移除箱组（产品保留）","Quitar grupo (conservar productos)","Remove group (keep products)")}</button></section>)}
          <button type="button" className="btn btn-ghost" disabled={disabled} onClick={() => update({groups:[...draft.groups,{id:"group-"+crypto.randomUUID(),label:"",cartons:null,grossWeightKg:null,cbm:null,items:[]}]})}>{t("添加箱组","Agregar grupo de cajas","Add carton group")}</button>{!hideSummary&&totalView}
        </section>
        <section className={[s.card,s.stack].join(" ")} aria-label={t("运输声明","Declaración para transporte","Transport declaration")}><h3>{t("电池及受管制货物","Baterías y carga regulada","Batteries and regulated cargo")}</h3><p className={s.muted}>{t("请核对实际货物。修改货物后须重新声明。此声明不是监管批准。","Revisa la mercancía real. Si cambias la carga, vuelve a declarar estos datos. La declaración requiere revisión operativa de DTD.","Review the actual goods. Declare these again after changing the cargo. DTD operational review is still required.")}</p><div className={s.fields}>{(["battery","specialCargo"] as const).map(key=><label className={s.field} key={key}><span>{key==="battery"?t("含电池","Lleva baterías","Contains batteries"):t("特殊或受管制货物","Carga especial o regulada","Special or regulated cargo")}</span><select disabled={disabled} value={draft.transportDeclarations?.[key]===true?"yes":draft.transportDeclarations?.[key]===false?"no":""} onChange={event=>update({transportDeclarations:{battery:draft.transportDeclarations?.battery??null,specialCargo:draft.transportDeclarations?.specialCargo??null,[key]:event.target.value==="yes"?true:event.target.value==="no"?false:null}})}><option value="">{pending}</option><option value="yes">{t("是","Sí","Yes")}</option><option value="no">{t("否","No","No")}</option></select></label>)}</div></section>
        <details className={s.card}><summary>{t("文件声明的总计","Totales declarados en el documento","Declared document totals")}</summary><p className={s.muted}>{t("保留原文件总计用于核对。未知请留空。","Conserva los totales originales para compararlos; deja vacío lo desconocido.","Keep original totals for comparison; leave unknown values empty.")}</p><div className={s.fields}>{(["cartons","grossWeightKg","netWeightKg","cbm","amount"] as const).map((key,i) => <div key={key}>{field([t("箱数","Cajas","Cartons"),t("总毛重（kg）","Peso bruto total (kg)","Total gross weight (kg)"),t("总净重（kg）","Peso neto total (kg)","Total net weight (kg)"),"CBM",t("金额","Importe","Amount")][i],draft.declaredTotals[key]??null,v => update({declaredTotals:{...draft.declaredTotals,[key]:key === "cartons" && numeric(v)!==null ? Math.floor(numeric(v)!) : numeric(v)}}),{numeric:true})}</div>)}</div></details>
        </>}
        </>}
        {section!=="supplier"&&issues.length > 0 && <section className={[s.card,s.stack].join(" ")} aria-label={t("待审核","Pendientes de revisión","Review needed")}><h3>{t("待审核","Pendientes de revisión","Review needed")} · {issues.length}</h3>{issues.map(issue => <div key={issue.id} className={s.notice}><p><strong>{documentIssueLocation(issue,draft,locale)}</strong></p><p>{documentIssueLabel(issue,locale)}</p>{draft.issues.some(i => i.id === issue.id) && <details><summary>{t("查看原始提示","Ver detalle original","View original detail")}</summary><p>{issue.message}</p><label className={s.actions}><input type="checkbox" disabled={disabled} checked={!!issue.resolved} onChange={e => resolver(issue.id, e.target.checked)}/>{t("已核对并修正数据","Revisé y corregí el dato","I reviewed and corrected this value")}</label></details>}</div>)}</section>}
        {revisadas.length > 0 && <details className={s.card}><summary>{t("已核对","Ya revisadas","Already reviewed")} · {revisadas.length}</summary><p className={s.muted}>{t("这些提示已标记为已核对。如需重新检查，请取消勾选。","Estas incidencias quedaron marcadas como revisadas. Desmárcalas para volver sobre ellas.","These were marked as reviewed. Uncheck one to look at it again.")}</p>{revisadas.map(issue => <div key={issue.id} className={s.notice}><p><strong>{documentIssueLocation(issue,draft,locale)}</strong></p><p>{documentIssueLabel(issue,locale)}</p><label className={s.actions}><input type="checkbox" disabled={disabled} checked onChange={() => resolver(issue.id, false)}/>{t("已核对并修正数据","Revisé y corregí el dato","I reviewed and corrected this value")}</label></div>)}</details>}
        {!!draft.sources.length && <details className={s.card}><summary>{t("提取来源 · 待审核","Fuentes extraídas · por revisar","Extracted sources · review needed")}</summary>{draft.sources.map(source => <SourceEvidence key={source.id} source={source} draft={draft} locale={locale}/>)}</details>}
        {view === "standard" && <div className={[s.card,s.sheet,s.stack].join(" ")}><button type="button" className="btn btn-ghost" disabled={disabled} onClick={()=>setView("guided")}>{t("编辑文件资料","Editar datos del documento","Edit document details")}</button>{sheet}</div>}
      </div>
    </div>
    {!hidePrint&&<div className={[s.print,"pl-doc","pl-print-only"].join(" ")}>{sheet}</div>}
  </div>;
}
