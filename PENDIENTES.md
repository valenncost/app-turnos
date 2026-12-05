# Pendientes (versión de prueba)

- Nombre y logo definitivos de la app: el nombre en `src/lib/brand.ts` y el logo en `src/components/marca.tsx` (hoy es provisorio:
  inicial + punto naranja). También `public/icon.svg` y `public/manifest.webmanifest`.
- Mails/WhatsApp de confirmación al cliente (Resend / WhatsApp API).
- App nativa (Expo) para App Store y Play Store.

## Admin, planes, sedes y avisos (tanda 5)

- **Aplicar `supabase/migrations/0005_admin_planes.sql`** en el SQL editor. Sin eso la app sigue como antes: no hay planes, avisos,
  sedes ni admin (el panel no se rompe: esas partes simplemente no aparecen). Al aplicarla, los negocios que ya existen quedan con
  15 días de prueba desde ese día.
- **Variables en Cloudflare Pages** (Settings → Variables and Secrets, en Production): `MP_ACCESS_TOKEN` (Access Token de producción de
  la app de Mercado Pago), `SUPABASE_SERVICE_ROLE_KEY` (secret key de Supabase) y `SUPABASE_URL`. Opcional: `MP_WEBHOOK_SECRET`
  (clave secreta de las notificaciones, para validar la firma). Mientras falten, "Pagar" responde "Los pagos todavía no están
  configurados" y el plan se puede activar a mano desde el admin ("Marcar pagado").
- **Webhook en Mercado Pago**: en Tus integraciones → la app → Webhooks, cargar `https://<dominio>/api/mp/webhook` con los eventos
  de Suscripciones (planes y suscripciones, y pagos autorizados de suscripciones).
- **Probar el pago con una cuenta real de Mercado Pago**: las Functions están probadas contra un Mercado Pago simulado (crear la
  suscripción, aviso de autorizada, pago rechazado, cambio de plan y baja), pero nunca contra la API real. Antes de cobrarle a un
  cliente, hacer una suscripción de punta a punta (ideal: con usuarios de prueba). Ojo: Mercado Pago exige que el mail del pagador
  sea el de su cuenta, por eso se pide en la hoja de pago.
- Si la primera cuota tiene que arrancar al terminar la prueba: hoy se manda `start_date` con esa fecha. Confirmar en la prueba
  real que Mercado Pago lo respeta.
- Contacto de soporte: `SOPORTE_WHATSAPP` y `SOPORTE_MAIL` en `src/lib/brand.ts` están vacíos. Al cargarlos aparecen solos en
  Tu plan y en Ayuda.
- Más superadmins: correr la línea comentada al final de la 0005 con su mail (por ejemplo, el de Ale).
- Aviso de "tu prueba termina en X días": hoy sale cuando el dueño abre el panel. Si se activa la extensión `pg_cron` en Supabase y
  se vuelve a correr la 0005, además sale solo todos los días. Falta mandarlo también por mail.
- Notificaciones push con la app cerrada (service worker + Web Push). Hoy la notificación del navegador sale con la app abierta
  en otra pestaña o en segundo plano.
- Cambiar el precio de un plan no actualiza los débitos de Mercado Pago que ya están activos.
- Cambio de plan con pago manual: lo hace el admin (el negocio no puede solo).
- Multi-sede: mover un negocio ya creado adentro de una marca (hoy una sede se crea desde "Agregar sede"), clientes compartidos
  entre sedes y un reporte consolidado con fechas a elegir (el panel central muestra hoy y el mes).
- Admin: exportar la lista de negocios, y avisarle por mail/WhatsApp a quien se le vence la prueba.
- Recuperar contraseña ("Me olvidé la contraseña") en `/ingresar`.

## Mi sitio (web del negocio)

- Aplicar `supabase/migrations/0002_mi_sitio.sql` en el SQL editor (columnas, bucket `sitios`, gastos, Realtime).
- Vista previa al compartir: ya la escriben las Pages Functions de `/r/*` y `/tarjeta/*`. Falta una imagen por defecto de la app
  para los negocios que no subieron portada ni logo (hoy esos links salen sin imagen), y lo mismo para `/turno/*`.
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
- Una cuenta en negocios de marcas distintas (hoy se puede estar en varias sedes de la misma marca, no en dos marcas).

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
- Modo oscuro en la landing y en `/sumate` (hoy: panel, admin, ingresar, onboarding y ayuda; la web pública usa sus temas).
