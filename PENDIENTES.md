# Pendientes (versión de prueba)

- Nombre definitivo de la app (cambiar `src/lib/brand.ts`).
- Mails/WhatsApp de confirmación al cliente (Resend / WhatsApp API).
- Suscripciones y prueba de 15 días (Mercado Pago).
- Panel de administración (Valen y Ale): negocios, pruebas, pagos, bajas.
- Fidelización (tarjeta de sellos), comisiones, stock, multisede.
- App nativa (Expo) para App Store y Play Store.

## Mi sitio (web del negocio)

- Aplicar `supabase/migrations/0002_mi_sitio.sql` en el SQL editor (columnas, bucket `sitios`, gastos, Realtime).
- Vista previa al compartir el link (título, descripción e imagen por negocio): hoy se ponen desde el navegador,
  así que Google los lee pero WhatsApp/Instagram muestran los de la app. Hace falta una Pages Function que los escriba en el HTML.
- Elegir el encuadre de la portada (hoy se centra) y arrastrar para ordenar la galería (hoy se ordena con Antes / Después).
- Aviso al salir del editor con cambios sin guardar cuando se navega dentro del panel (hoy avisa solo al cerrar o recargar).
- Color de marca y logo también en `/turno/<token>`.
- Dominio propio por negocio.
