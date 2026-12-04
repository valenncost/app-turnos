export type Rubro = { id: string; label: string; servicios: { name: string; price: number; duration_min: number }[] };

export const RUBROS: Rubro[] = [
  { id: "barberia", label: "Barbería", servicios: [
    { name: "Corte", price: 12000, duration_min: 30 },
    { name: "Corte + barba", price: 16000, duration_min: 45 },
    { name: "Perfilado de barba", price: 7000, duration_min: 20 },
  ] },
  { id: "unas", label: "Uñas", servicios: [
    { name: "Esmaltado semipermanente", price: 14000, duration_min: 60 },
    { name: "Kapping", price: 18000, duration_min: 90 },
    { name: "Esculpidas", price: 25000, duration_min: 120 },
  ] },
  { id: "estetica", label: "Estética", servicios: [
    { name: "Limpieza facial", price: 20000, duration_min: 60 },
    { name: "Perfilado de cejas", price: 8000, duration_min: 30 },
    { name: "Lifting de pestañas", price: 18000, duration_min: 60 },
  ] },
  { id: "peluqueria", label: "Peluquería", servicios: [
    { name: "Corte", price: 14000, duration_min: 45 },
    { name: "Color", price: 35000, duration_min: 120 },
    { name: "Brushing", price: 10000, duration_min: 40 },
  ] },
  { id: "masajes", label: "Masajes", servicios: [
    { name: "Masaje descontracturante", price: 25000, duration_min: 60 },
    { name: "Masaje relajante", price: 22000, duration_min: 60 },
  ] },
  { id: "depilacion", label: "Depilación", servicios: [
    { name: "Piernas completas", price: 15000, duration_min: 45 },
    { name: "Cavado", price: 9000, duration_min: 30 },
  ] },
  { id: "psicologia", label: "Psicología", servicios: [
    { name: "Sesión individual", price: 30000, duration_min: 50 },
    { name: "Primera entrevista", price: 30000, duration_min: 60 },
  ] },
  { id: "otro", label: "Otro", servicios: [] },
];
