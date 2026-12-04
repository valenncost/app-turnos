# Pendientes (versión de prueba)

- Nombre definitivo de la app (cambiar `src/lib/brand.ts`).
- Mails/WhatsApp de confirmación al cliente (Resend / WhatsApp API).
- Suscripciones y prueba de 15 días (Mercado Pago).
- Panel de administración (Valen y Ale): negocios, pruebas, pagos, bajas.
- Multisede.
- App nativa (Expo) para App Store y Play Store.

## Mi sitio (web del negocio)

- Aplicar `supabase/migrations/0002_mi_sitio.sql` en el SQL editor (columnas, bucket `sitios`, gastos, Realtime).
- Vista previa al compartir el link (título, descripción e imagen por negocio): hoy se ponen desde el navegador,
  así que Google los lee pero WhatsApp/Instagram muestran los de la app. Hace falta una Pages Function que los escriba en el HTML.
- Arrastrar para ordenar la galería (hoy se ordena con Antes / Después).
- Aviso al salir del editor con cambios sin guardar cuando se navega dentro del panel (hoy avisa solo al cerrar o recargar).
- Color de marca y logo también en `/turno/<token>`.
- Dominio propio por negocio.

## Equipo y agenda (tanda 3)

- Aplicar `supabase/migrations/0003_equipo_agenda.sql` en el SQL editor (roles e invitaciones, horarios por profesional, reprogramar,
  categorías y costo, reservas online sí/no, turnos pasados). Sin eso: no se puede invitar, ni guardar las reglas nuevas, ni reprogramar desde `/turno`.
- Avisarle al cliente y al negocio cuando un turno se reprograma (hoy solo se ve en el panel: "Reprogramado: antes era…").
- Arrastrar un turno en la grilla para moverlo (hoy: detalle → Reprogramar).
- Que el profesional pueda cambiar su propia foto y su horario (hoy lo hace el dueño o un encargado).
- Clientes por profesional en la base: hoy el filtro "solo los que atendió" es de la interfaz (los turnos y los cobros sí están cerrados por RLS).
- Una cuenta en más de un negocio (hoy una invitación se rechaza si esa cuenta ya está en otro).

## Caja y equipo (tanda 4)

- Aplicar `supabase/migrations/0004_caja_equipo.sql` en el SQL editor. Sin eso no andan: productos, sueldos, cierre de caja, anular cobros,
  tarjeta de sellos, fotos y notas privadas, archivar gente. Lo de antes (reservar, cobrar, gastos) sigue andando igual.
- **Borrar el usuario de auth**: "Eliminar mi negocio" borra el negocio y todo lo suyo (policy `biz_delete` + cascada), pero la cuenta (mail)
  queda en `auth.users`. Hace falta una edge function con la service key que borre el usuario y sus archivos de Storage (`sitios/<id>/` y `fichas/<id>/`).
- Apple Wallet / Google Wallet para la tarjeta de sellos (hoy: link `/tarjeta/<token>` + "Agregar a inicio").
- Deshacer una liquidación de sueldo ya marcada como pagada (hoy no se puede desde la app).
- Sueldo fijo además de la comisión, y bonos (hoy: comisión − adelantos − descuentos).
- La comisión de un turno todavía sin liquidar usa el % y el costo de insumos de hoy; recién queda fija al marcar el período como pagado.
- Sueldos trae las líneas sin liquidar de los últimos 180 días.
- Ajuste de stock con motivo (compra, rotura) e historial de movimientos; hoy el stock se corrige editando el producto.
- Vender un producto a un cliente con ficha desde un cobro suelto (hoy la venta suelta no queda en la ficha).
- Reportes: exportar a Excel/CSV. Analíticas: la ocupación no descuenta los bloqueos.
- Escanear el QR de la tarjeta desde el panel para sumar un sello.
- Aviso al cliente (WhatsApp/mail) cuando completa la tarjeta.
- Modo oscuro también en ingresar / onboarding (hoy solo el panel; la web pública usa sus temas).
