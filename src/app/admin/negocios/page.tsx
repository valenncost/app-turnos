"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search, X } from "lucide-react";
import { supabase, errorMsg } from "@/lib/supabase";
import { fechaCorta, relativo, vence, type Fila } from "@/lib/admin";
import { ESTADO_PLAN, type Estado, type Plan } from "@/lib/plan";
import { RUBROS, ICONO } from "@/lib/rubros";
import { plural } from "@/lib/format";
import { Aviso, Button, Empty, Select, Skeleton, cx } from "@/components/ui";
import { EstadoPlan, LogoNegocio } from "@/components/admin";

const PAGINA = 50;
const ESTADOS = Object.keys(ESTADO_PLAN) as Estado[];
const rubroDe = (id: string) => RUBROS.find((r) => r.id === id)?.label ?? id;

export default function AdminNegocios() {
  const [q, setQ] = useState("");
  const [rubro, setRubro] = useState("");
  const [plan, setPlan] = useState("");
  const [estado, setEstado] = useState("");
  const [planes, setPlanes] = useState<Plan[]>([]);
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [total, setTotal] = useState(0);
  const [mas, setMas] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const pedido = useRef(0);

  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get("estado");
    if (e && ESTADOS.includes(e as Estado)) setEstado(e);
    setListo(true);
    supabase.from("plans").select("*").order("sort").then(({ data }) => setPlanes((data ?? []) as Plan[]));
  }, []);

  const cargar = useCallback(async (desde: number) => {
    const yo = ++pedido.current;
    if (desde === 0) setFilas(null); else setMas(true);
    const { data, error: e } = await supabase.rpc("admin_businesses", { p_q: q.trim() || null, p_rubro: rubro || null, p_plan: plan || null, p_estado: estado || null, p_limit: PAGINA, p_offset: desde });
    if (yo !== pedido.current) return;
    setMas(false);
    if (e || !data) { setFilas([]); return setError(e ? errorMsg(e) : "No pudimos cargar los negocios"); }
    const d = data as { total: number; items: Fila[] };
    setError(null); setTotal(d.total);
    setFilas((f) => (desde === 0 ? d.items : [...(f ?? []), ...d.items]));
  }, [q, rubro, plan, estado]);
  useEffect(() => {
    if (!listo) return;
    const t = setTimeout(() => cargar(0), q ? 250 : 0);
    return () => clearTimeout(t);
  }, [cargar, listo, q]);

  const filtros = Boolean(q || rubro || plan || estado);
  const limpiar = () => { setQ(""); setRubro(""); setPlan(""); setEstado(""); window.history.replaceState(null, "", "/admin/negocios/"); };
  const chico = "!h-11 !text-[14.5px] !px-3.5 !pr-9";

  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-3">
        <div><p className="eyebrow">Admin</p><h1 className="titulo mt-1.5">Negocios</h1></div>
        {filas && <p className="text-[14px] text-tinta-3 num pb-1">{plural(total, "negocio", "negocios")}</p>}
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-[minmax(0,1fr)_196px_186px_186px] gap-2">
        <div className="relative col-span-2 lg:col-span-1">
          <Search className="size-[18px] text-tinta-3 absolute left-3.5 top-[13px] pointer-events-none" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, link o mail del dueño" aria-label="Buscar negocios"
            className="w-full h-11 pl-10 pr-10 rounded-[var(--radius-control)] bg-tarjeta border border-linea outline-none text-[14.5px] transition-[border-color,box-shadow] hover:border-gris focus:border-tinta focus:shadow-[0_0_0_3px_rgba(18,18,18,0.08)]" />
          {q && <button type="button" aria-label="Borrar búsqueda" onClick={() => setQ("")} className="absolute right-0 top-0 size-11 grid place-items-center text-tinta-3 hover:text-tinta"><X className="size-[18px]" /></button>}
        </div>
        <Select aria-label="Estado" value={estado} onChange={(e) => setEstado(e.target.value)} className={chico}>
          <option value="">Todos los estados</option>
          {ESTADOS.map((e) => <option key={e} value={e}>{ESTADO_PLAN[e].nombre}</option>)}
        </Select>
        <Select aria-label="Plan" value={plan} onChange={(e) => setPlan(e.target.value)} className={chico}>
          <option value="">Todos los planes</option>
          {planes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          <option value="ninguno">Sin plan elegido</option>
        </Select>
        <Select aria-label="Rubro" value={rubro} onChange={(e) => setRubro(e.target.value)} className={cx(chico, "max-lg:col-span-2")}>
          <option value="">Todos los rubros</option>
          {RUBROS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </Select>
      </div>

      {error && <Aviso tono="mal">{error}</Aviso>}
      {filas === null ? <div className="space-y-2" aria-busy="true">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-[64px] !rounded-[14px]" />)}</div>
        : filas.length === 0 ? !error && (
          <div className="bg-tarjeta border border-linea rounded-[18px]">
            <Empty img={ICONO.lupa} title={filtros ? "Ningún negocio coincide" : "Todavía no hay negocios"} text={filtros ? "Probá con otra búsqueda o sacá algún filtro." : "Cuando alguien cree su agenda, aparece acá."}>
              {filtros && <Button size="sm" variant="secundario" onClick={limpiar}>Sacar filtros</Button>}
            </Empty>
          </div>
        ) : (
          <>
            {/* Escritorio: tabla */}
            <div className="hidden lg:block bg-tarjeta border border-linea rounded-[18px] shadow-card overflow-hidden">
              <table className="w-full text-[14px]">
                <thead>
                  <tr className="text-left text-[12px] font-semibold uppercase tracking-[0.06em] text-tinta-3 border-b border-linea">
                    <th className="font-semibold pl-5 pr-3 h-11">Negocio</th><th className="font-semibold px-3">Plan</th><th className="font-semibold px-3">Estado</th>
                    <th className="font-semibold px-3">Fecha clave</th><th className="font-semibold px-3 text-right">Equipo</th><th className="font-semibold px-3 text-right">Turnos 30 d</th><th className="font-semibold pl-3 pr-5 text-right">Alta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-linea">
                  {filas.map((f) => {
                    const v = vence(f);
                    return (
                      <tr key={f.id} className="group relative transition-colors hover:bg-hueso/70">
                        <td className="pl-5 pr-3 py-2.5 max-w-[320px]">
                          <Link href={`/admin/negocio/?id=${f.id}`} className="flex items-center gap-3 min-w-0 after:absolute after:inset-0">
                            <LogoNegocio logo={f.logo_url} rubro={f.rubro} />
                            <span className="min-w-0">
                              <span className="flex items-center gap-2"><span className="font-semibold tracking-[-0.01em] truncate">{f.name}</span>{f.is_site && <span className="shrink-0 h-[20px] px-1.5 rounded-[6px] bg-hueso-2 text-[11px] font-semibold text-tinta-2 inline-flex items-center">Sede</span>}</span>
                              <span className="block text-[12.5px] text-tinta-3 truncate">{f.owner_email ?? "sin dueño"} · {rubroDe(f.rubro)}</span>
                            </span>
                          </Link>
                        </td>
                        <td className="px-3 whitespace-nowrap">{f.plan ?? <span className="text-tinta-3">Sin elegir</span>}</td>
                        <td className="px-3"><EstadoPlan estado={f.estado} /></td>
                        <td className="px-3 whitespace-nowrap num">{v.v ? <><span className="text-tinta-3">{v.l}</span> {fechaCorta(v.v)}</> : <span className="text-tinta-3">–</span>}</td>
                        <td className="px-3 text-right num">{f.professionals}</td>
                        <td className={cx("px-3 text-right num", f.appointments_30d === 0 && "text-tinta-3")}>{f.appointments_30d}</td>
                        <td className="pl-3 pr-5 text-right num whitespace-nowrap text-tinta-2">{fechaCorta(f.created_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {/* Celu: tarjetas */}
            <ul className="lg:hidden bg-tarjeta border border-linea rounded-[18px] shadow-card divide-y divide-linea overflow-hidden">
              {filas.map((f) => {
                const v = vence(f);
                return (
                  <li key={f.id}>
                    <Link href={`/admin/negocio/?id=${f.id}`} className="flex items-center gap-3 px-4 py-3 min-h-[76px] active:bg-hueso">
                      <LogoNegocio logo={f.logo_url} rubro={f.rubro} size={42} />
                      <span className="flex-1 min-w-0">
                        <span className="flex items-center gap-2"><span className="font-semibold tracking-[-0.01em] truncate">{f.name}</span><EstadoPlan estado={f.estado} className="!h-[22px] !text-[11px]" /></span>
                        <span className="block text-[12.5px] text-tinta-3 truncate">{f.owner_email ?? "sin dueño"}</span>
                        <span className="block text-[12.5px] text-tinta-2 truncate num mt-0.5">{f.plan ?? "Sin plan"}{v.v ? ` · ${v.l.toLowerCase()} ${fechaCorta(v.v)}` : ""} · {plural(f.appointments_30d, "turno", "turnos")} en 30 d</span>
                      </span>
                      <ChevronRight className="size-5 text-gris shrink-0" />
                    </Link>
                  </li>
                );
              })}
            </ul>
            {filas.length < total && <div className="flex justify-center"><Button variant="secundario" loading={mas} onClick={() => cargar(filas.length)}>Ver más ({total - filas.length})</Button></div>}
            <p className="text-[12.5px] text-tinta-3">Última actividad = último turno cargado. {filas.some((f) => f.last_activity) ? `El más reciente: ${relativo(filas.map((f) => f.last_activity).filter(Boolean).sort().pop())}.` : ""}</p>
          </>
        )}
    </div>
  );
}
