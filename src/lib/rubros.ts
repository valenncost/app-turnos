export type Rubro = { id: string; label: string; icon: string; servicios: { name: string; price: number; duration_min: number }[] };

export const RUBROS: Rubro[] = [
  { id: "barberia", label: "Barbería", icon: "/rubros/barberia.webp", servicios: [
    { name: "Corte", price: 12000, duration_min: 30 },
    { name: "Corte + barba", price: 16000, duration_min: 45 },
    { name: "Perfilado de barba", price: 7000, duration_min: 20 },
  ] },
  { id: "unas", label: "Uñas", icon: "/rubros/unas.webp", servicios: [
    { name: "Esmaltado semipermanente", price: 14000, duration_min: 60 },
    { name: "Kapping", price: 18000, duration_min: 90 },
    { name: "Esculpidas", price: 25000, duration_min: 120 },
  ] },
  { id: "estetica", label: "Estética", icon: "/rubros/estetica.webp", servicios: [
    { name: "Limpieza facial", price: 20000, duration_min: 60 },
    { name: "Perfilado de cejas", price: 8000, duration_min: 30 },
    { name: "Lifting de pestañas", price: 18000, duration_min: 60 },
  ] },
  { id: "peluqueria", label: "Peluquería", icon: "/rubros/peluqueria.webp", servicios: [
    { name: "Corte", price: 14000, duration_min: 45 },
    { name: "Color", price: 35000, duration_min: 120 },
    { name: "Brushing", price: 10000, duration_min: 40 },
  ] },
  { id: "masajes", label: "Masajes", icon: "/rubros/masajes.webp", servicios: [
    { name: "Masaje descontracturante", price: 25000, duration_min: 60 },
    { name: "Masaje relajante", price: 22000, duration_min: 60 },
  ] },
  { id: "depilacion", label: "Depilación", icon: "/rubros/depilacion.webp", servicios: [
    { name: "Piernas completas", price: 15000, duration_min: 45 },
    { name: "Cavado", price: 9000, duration_min: 30 },
  ] },
  { id: "psicologia", label: "Psicología", icon: "/rubros/psicologia.webp", servicios: [
    { name: "Sesión individual", price: 30000, duration_min: 50 },
    { name: "Primera entrevista", price: 30000, duration_min: 60 },
  ] },
  { id: "otro", label: "Otro", icon: "/rubros/otro.webp", servicios: [] },
];

/** Ícono 3D del rubro (Fluent Emoji, MIT). Si el rubro no existe, cae en "otro". */
export const rubroIcon = (id: string | null | undefined) => RUBROS.find((r) => r.id === id)?.icon ?? "/rubros/otro.webp";

/** Íconos 3D de la interfaz (estados vacíos, bienvenida, confirmaciones) */
export const ICONO = {
  fiesta: "/rubros/ui-fiesta.webp",
  calendario: "/rubros/ui-calendario.webp",
  plata: "/rubros/ui-plata.webp",
  clientes: "/rubros/ui-clientes.webp",
  lupa: "/rubros/ui-lupa.webp",
  zzz: "/rubros/ui-zzz.webp",
  check: "/rubros/ui-check.webp",
  link: "/rubros/ui-link.webp",
  hola: "/rubros/ui-hola.webp",
  cohete: "/rubros/ui-cohete.webp",
  recibo: "/rubros/ui-recibo.webp",
  reloj: "/rubros/ui-reloj.webp",
  tienda: "/rubros/ui-tienda.webp",
  etiqueta: "/rubros/ui-etiqueta.webp",
  celular: "/rubros/ui-celular.webp",
  persona: "/rubros/ui-persona.webp",
  equipo: "/rubros/ui-equipo.webp",
  manos: "/rubros/ui-manos.webp",
  rayo: "/rubros/ui-rayo.webp",
  billete: "/rubros/ui-billete.webp",
  tarjeta: "/rubros/ui-tarjeta.webp",
  grafico: "/rubros/ui-grafico.webp",
  candado: "/rubros/ui-candado.webp",
  ajustes: "/rubros/ui-ajustes.webp",
  mundo: "/rubros/ui-mundo.webp",
  pin: "/rubros/ui-pin.webp",
  estrella: "/rubros/ui-estrella.webp",
  nota: "/rubros/ui-nota.webp",
  campana: "/rubros/ui-campana.webp",
  bolsa: "/rubros/ui-bolsa.webp",
  festejo: "/rubros/ui-festejo.webp",
  ficha: "/rubros/ui-ficha.webp",
  cronometro: "/rubros/ui-cronometro.webp",
  mes: "/rubros/ui-mes.webp",
  paquete: "/rubros/ui-paquete.webp",
  bolsas: "/rubros/ui-bolsas.webp",
  luna: "/rubros/ui-luna.webp",
  tacho: "/rubros/ui-tacho.webp",
  ticket: "/rubros/ui-ticket.webp",
  regalo: "/rubros/ui-regalo.webp",
  camara: "/rubros/ui-camara.webp",
  barras: "/rubros/ui-barras.webp",
  trofeo: "/rubros/ui-trofeo.webp",
  moneda: "/rubros/ui-moneda.webp",
  portapapeles: "/rubros/ui-portapapeles.webp",
  impresora: "/rubros/ui-impresora.webp",
  corona: "/rubros/ui-corona.webp",
} as const;
