import type { jsPDF } from "jspdf";
import type { RowInput } from "jspdf-autotable";
import { APP_NAME } from "./brand";

/** PDFs que se arman en el navegador (reporte de ventas y cierre de caja). jsPDF se baja recién al exportar. */
export type Marca = { nombre: string; color?: string | null; logo?: string | null; direccion?: string | null };
type RGB = [number, number, number];

const TINTA: RGB = [18, 18, 18], APOYO: RGB = [107, 107, 102], LINEA: RGB = [228, 228, 220], HUESO: RGB = [245, 245, 240];
const M = 14; // margen en mm

const rgb = (hex: string | null | undefined): RGB => {
  const h = /^#[0-9a-f]{6}$/i.test(hex ?? "") ? hex! : "#121212";
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
};
const claro = ([r, g, b]: RGB) => (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62;
/** $ 12.000 (las fuentes del PDF no traen el signo menos tipográfico) */
export const plata = (n: number | string | null | undefined) => {
  const v = Math.round(Number(n || 0));
  return `${v < 0 ? "-" : ""}$ ${Math.abs(v).toLocaleString("es-AR")}`;
};
const ahora = () => new Date().toLocaleString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Argentina/Buenos_Aires" });

/** El logo como PNG (jsPDF no lee webp). Si no se puede bajar, sigue sin logo. */
async function logoPng(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise<void>((ok, mal) => { img.onload = () => ok(); img.onerror = () => mal(new Error("logo")); img.src = url; });
    const l = 192, c = document.createElement("canvas");
    c.width = c.height = l;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    const k = Math.max(l / img.naturalWidth, l / img.naturalHeight);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, l, l);
    ctx.drawImage(img, (l - img.naturalWidth * k) / 2, (l - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
    return c.toDataURL("image/png");
  } catch { return null; }
}

export type Hoja = { doc: jsPDF; y: number; ancho: number; color: RGB; sobre: RGB };

/** Hoja A4 con el encabezado del negocio: logo, nombre, título y período */
async function nueva(marca: Marca, titulo: string, sub: string): Promise<Hoja> {
  const { jsPDF: PDF } = await import("jspdf");
  const doc = new PDF({ unit: "mm", format: "a4" });
  const ancho = doc.internal.pageSize.getWidth();
  const color = rgb(marca.color), sobre: RGB = claro(color) ? TINTA : [255, 255, 255];
  const logo = await logoPng(marca.logo);
  const L = 15;
  if (logo) doc.addImage(logo, "PNG", M, M, L, L);
  else {
    doc.setFillColor(...color); doc.roundedRect(M, M, L, L, 3, 3, "F");
    doc.setTextColor(...sobre); doc.setFont("helvetica", "bold"); doc.setFontSize(18);
    doc.text((marca.nombre.trim()[0] ?? "·").toUpperCase(), M + L / 2, M + L / 2 + 2.3, { align: "center" });
  }
  doc.setTextColor(...TINTA); doc.setFont("helvetica", "bold"); doc.setFontSize(15);
  doc.text(marca.nombre, M + L + 5, M + 6.5, { maxWidth: ancho / 2 - M - L });
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...APOYO);
  if (marca.direccion) doc.text(marca.direccion, M + L + 5, M + 12, { maxWidth: ancho / 2 - M - L });
  doc.setTextColor(...TINTA); doc.setFont("helvetica", "bold"); doc.setFontSize(13);
  doc.text(titulo, ancho - M, M + 6.5, { align: "right" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...APOYO);
  doc.text(sub, ancho - M, M + 12, { align: "right" });
  doc.setFillColor(...color); doc.rect(M, M + L + 5, ancho - 2 * M, 0.9, "F");
  return { doc, y: M + L + 13, ancho, color, sobre };
}

/** Fila de cifras destacadas: etiqueta chica y número grande, en cajas */
function cifras(h: Hoja, items: { l: string; v: string; fuerte?: boolean }[]) {
  const { doc } = h, hueco = 3, w = (h.ancho - 2 * M - hueco * (items.length - 1)) / items.length, alto = 19;
  items.forEach((it, i) => {
    const x = M + i * (w + hueco);
    if (it.fuerte) doc.setFillColor(...h.color); else doc.setFillColor(...HUESO);
    doc.roundedRect(x, h.y, w, alto, 2.5, 2.5, "F");
    doc.setFont("helvetica", "normal"); doc.setFontSize(8);
    if (it.fuerte) doc.setTextColor(...h.sobre); else doc.setTextColor(...APOYO);
    doc.text(it.l.toUpperCase(), x + 4, h.y + 6.5, { charSpace: 0.2 });
    doc.setFont("helvetica", "bold"); doc.setFontSize(13);
    if (it.fuerte) doc.setTextColor(...h.sobre); else doc.setTextColor(...TINTA);
    doc.text(it.v, x + 4, h.y + 14);
  });
  h.y += alto + 8;
}

function subtitulo(h: Hoja, t: string) {
  h.doc.setFont("helvetica", "bold"); h.doc.setFontSize(10.5); h.doc.setTextColor(...TINTA);
  h.doc.text(t, M, h.y); h.y += 4;
}

type Col = { t: string; der?: boolean; ancho?: number };
async function tabla(h: Hoja, cols: Col[], filas: RowInput[], pie?: RowInput) {
  const autoTable = (await import("jspdf-autotable")).default;
  autoTable(h.doc, {
    startY: h.y, margin: { left: M, right: M, bottom: 18 },
    head: [cols.map((c) => c.t)], body: filas, foot: pie ? [pie] : undefined, showFoot: "lastPage",
    theme: "plain",
    styles: { font: "helvetica", fontSize: 8.5, cellPadding: { top: 2.4, bottom: 2.4, left: 2.5, right: 2.5 }, textColor: TINTA, lineColor: LINEA, lineWidth: { bottom: 0.15 }, overflow: "linebreak" },
    headStyles: { fillColor: h.color, textColor: h.sobre, fontStyle: "bold", fontSize: 8, lineWidth: 0 },
    footStyles: { fillColor: HUESO, textColor: TINTA, fontStyle: "bold", lineWidth: 0 },
    alternateRowStyles: { fillColor: [251, 251, 248] },
    columnStyles: Object.fromEntries(cols.map((c, i) => [i, { halign: c.der ? "right" : "left", cellWidth: c.ancho ?? "auto" }])),
    didParseCell: (d) => { if (d.section !== "body" && cols[d.column.index]?.der) d.cell.styles.halign = "right"; },
  });
  h.y = ((h.doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? h.y) + 9;
}

/** Pie con fecha de emisión y número de página, y descarga */
function cerrar(h: Hoja, archivo: string) {
  const { doc } = h, n = doc.getNumberOfPages(), alto = doc.internal.pageSize.getHeight();
  const emitido = ahora();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setDrawColor(...LINEA); doc.setLineWidth(0.15); doc.line(M, alto - 13, h.ancho - M, alto - 13);
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...APOYO);
    doc.text(`Generado con ${APP_NAME} · ${emitido}`, M, alto - 8.5);
    doc.text(`Página ${i} de ${n}`, h.ancho - M, alto - 8.5, { align: "right" });
  }
  doc.save(archivo);
}
const nombreArchivo = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/* ---------- Reporte de ventas ---------- */
export type FilaVenta = { fecha: string; hora: string; concepto: string; cliente: string; quien: string; tipo: string; metodo: string; monto: number };
export async function pdfVentas(o: {
  marca: Marca; periodo: string; filtros: string[]; total: number; efectivo: number; transferencia: number; servicios: number; productos: number; filas: FilaVenta[];
}) {
  const h = await nueva(o.marca, "Reporte de ventas", o.periodo);
  cifras(h, [
    { l: "Total vendido", v: plata(o.total), fuerte: true }, { l: "Efectivo", v: plata(o.efectivo) }, { l: "Transferencia", v: plata(o.transferencia) },
    { l: "Servicios", v: plata(o.servicios) }, { l: "Productos", v: plata(o.productos) },
  ]);
  if (o.filtros.length) {
    h.doc.setFont("helvetica", "normal"); h.doc.setFontSize(8.5); h.doc.setTextColor(...APOYO);
    h.doc.text(`Filtros: ${o.filtros.join(" · ")}`, M, h.y - 2); h.y += 4;
  }
  subtitulo(h, `Detalle · ${o.filas.length} ${o.filas.length === 1 ? "venta" : "ventas"}`);
  await tabla(h,
    [{ t: "Fecha", ancho: 22 }, { t: "Concepto" }, { t: "Cliente" }, { t: "Atendió / vendió" }, { t: "Tipo", ancho: 19 }, { t: "Pago", ancho: 25 }, { t: "Monto", der: true, ancho: 24 }],
    o.filas.map((f) => [`${f.fecha} ${f.hora}`, f.concepto, f.cliente, f.quien, f.tipo, f.metodo, plata(f.monto)]),
    ["", "Total", "", "", "", "", plata(o.total)]);
  cerrar(h, `ventas-${nombreArchivo(o.marca.nombre)}-${nombreArchivo(o.periodo)}.pdf`);
}

/* ---------- Cierre de caja ---------- */
export type MovimientoCierre = { hora: string; concepto: string; metodo: string; monto: number };
export async function pdfCierre(o: {
  marca: Marca; dia: string; cerradoPor?: string | null; cerradoA: string;
  inicial: number; efectivo: number; transferencias: number; gastosEfectivo: number; gastosTransferencia: number;
  esperado: number; contado: number; diferencia: number; nota?: string | null; movimientos: MovimientoCierre[]; gastos: MovimientoCierre[]; archivo: string;
}) {
  const h = await nueva(o.marca, "Cierre de caja", o.dia);
  cifras(h, [
    { l: "Efectivo esperado", v: plata(o.esperado) }, { l: "Efectivo contado", v: plata(o.contado) },
    { l: o.diferencia === 0 ? "Diferencia" : o.diferencia > 0 ? "Sobra" : "Falta", v: plata(Math.abs(o.diferencia)), fuerte: true },
  ]);
  subtitulo(h, "Resumen del día");
  await tabla(h, [{ t: "Concepto" }, { t: "Monto", der: true, ancho: 40 }], [
    ["Cambio con el que arrancó la caja", plata(o.inicial)],
    ["Cobrado en efectivo", plata(o.efectivo)],
    ["Gastos pagados en efectivo", plata(-o.gastosEfectivo)],
    ["Efectivo esperado en la caja", plata(o.esperado)],
    ["Efectivo contado", plata(o.contado)],
    ["Cobrado por transferencia", plata(o.transferencias)],
    ["Gastos pagados por transferencia", plata(-o.gastosTransferencia)],
  ], ["Vendido en el día (efectivo + transferencia)", plata(o.efectivo + o.transferencias)]);
  if (o.nota) {
    subtitulo(h, "Nota");
    h.doc.setFont("helvetica", "normal"); h.doc.setFontSize(9); h.doc.setTextColor(...TINTA);
    const lineas = h.doc.splitTextToSize(o.nota, h.ancho - 2 * M) as string[];
    h.doc.text(lineas, M, h.y + 1.5); h.y += lineas.length * 4.4 + 7;
  }
  if (o.movimientos.length) {
    subtitulo(h, `Cobros · ${o.movimientos.length}`);
    await tabla(h, [{ t: "Hora", ancho: 18 }, { t: "Concepto" }, { t: "Pago", ancho: 32 }, { t: "Monto", der: true, ancho: 30 }],
      o.movimientos.map((m) => [m.hora, m.concepto, m.metodo, plata(m.monto)]));
  }
  if (o.gastos.length) {
    subtitulo(h, `Gastos · ${o.gastos.length}`);
    await tabla(h, [{ t: "Hora", ancho: 18 }, { t: "Concepto" }, { t: "Pago", ancho: 32 }, { t: "Monto", der: true, ancho: 30 }],
      o.gastos.map((m) => [m.hora, m.concepto, m.metodo, plata(-m.monto)]));
  }
  h.doc.setFont("helvetica", "normal"); h.doc.setFontSize(8.5); h.doc.setTextColor(...APOYO);
  h.doc.text(`Cerrado el ${o.cerradoA}${o.cerradoPor ? ` por ${o.cerradoPor}` : ""}.`, M, Math.min(h.y, h.doc.internal.pageSize.getHeight() - 22));
  cerrar(h, o.archivo);
}
