# style.md — sistema visual

Vibra: app fintech/tech prolija (Lemon, Ztar, Revolut). Mucho aire, números grandes, superficies
claras sobre hueso, una tarjeta oscura por pantalla para la cifra que importa, e íconos 3D para darle onda.
Mobile-first (390 px); en escritorio el panel suma barra lateral.

Los tokens viven en `src/app/globals.css` (`@theme`) y los componentes en `src/components/ui.tsx`.
Si algo no está acá, no se inventa en la pantalla: se suma al sistema.

## Color

| Token | Valor | Uso |
|---|---|---|
| `hueso` | #F5F5F0 | Fondo de la app y de las hojas |
| `hueso-2` | #ECECE5 | Fondos hundidos: segmentados, skeletons, hover |
| `tinta` | #121212 | Texto, botón primario, selección |
| `tinta-2` | #3A3A38 | Texto secundario, labels |
| `tinta-3` | #6B6B66 | Texto de apoyo (cumple contraste AA sobre hueso y blanco) |
| `gris` | #A3A3A3 | Solo decorativo: placeholders, chevrons, bordes en hover. Nunca texto que haya que leer |
| `linea` | #E4E4DC | Bordes y divisores |
| `acento` | #FF6A13 | Acento. Ver reglas abajo |
| `ok` / `alerta` / `mal` (+ `-suave`) | — | Estados: confirmado / a confirmar y deuda / cancelado y errores |
| `tarjeta` | #FFFFFF | Superficie de tarjetas, inputs y botones secundarios. Usar `bg-tarjeta`, no `bg-white`: los temas de la web pública la cambian |
| `marca` / `marca-texto` | #121212 / #FFFFFF | Color del negocio en su web pública. Se pisa con `marcaVars()` en el contenedor; el texto se calcula por contraste |
| `whatsapp` | #25D366 | Solo para `WhatsAppButton` |

Reglas del naranja:
- Nunca de fondo dominante. Aparece en: el punto de la marca, la barra de avance, el check de selección,
  el punto de "hoy", y **un solo** botón por flujo (el paso que cierra: "Probalo gratis", "Crear mi agenda",
  "Confirmar turno", "Cobrar").
- Sobre naranja el texto va en `tinta` (no blanco: no llega a contraste).
- La tarjeta oscura (`tarjeta-tinta`) lleva un resplandor naranja muy suave en una esquina. Nada más.
- En la web pública del negocio (`/r/<slug>`) no hay naranja: el acento es `marca`, el color que eligió el negocio.
  Va solo de fondo (botones, día elegido, avance) con `text-marca-texto` arriba; nunca como color de texto suelto.

## Tipografía

Geist Sans. Jerarquía por tamaño y peso, no por color.

| Clase | Tamaño | Uso |
|---|---|---|
| `eyebrow` | 12 px, 600, mayúsculas, tracking .12em | Etiqueta arriba del título ("Paso 1 de 5", "Cobros") |
| `titulo` | 30 px, 600, tracking -0.035em | Un título por pantalla |
| `subtitulo` | 17 px, 600 | Título de sección |
| cuerpo | 16 px | Texto e inputs (16 px evita el zoom en iPhone) |
| apoyo | 13–14 px, `tinta-3` | Ayudas, metadatos |
| hero | 46–68 px, tracking -0.05em | Solo landing |

Números: siempre con `num` (tabulares). Las cifras grandes usan `<Money>`: el `$` va más chico y apagado,
el número a 44–48 px con tracking -0.04em. Horas en listas: 17 px semibold.

## Espaciado y forma

- Base 4 px. Margen de pantalla 20 px. Entre bloques 20 px (`space-y-5`); entre secciones grandes 36 px.
- Radios: tarjetas 22 px (`--radius-card`), hojas 28 px. Botones, botones de ícono, chips e inputs son rectángulos
  de 12 px (`--radius-boton`, `--radius-control`): se cambia en `globals.css` y cambia en toda la app. El segmentado
  lleva 14 px afuera y 10 px adentro. Pastilla (`rounded-full`) solo para lo que no se toca: estados, avatares, puntos, barras de avance.
- Bordes de 1 px en `linea`. Sombras: `shadow-card` (casi nada) en reposo, `shadow-flota` en lo que flota
  (barra de abajo, selección, hover), `shadow-hoja` en las hojas.
- Objetivos táctiles ≥ 44 px: botones 44 / 48 / 56 (`sm` / `md` / `lg`), inputs 52, filas de lista ≥ 68.
- Anchos: web del negocio 1120 px, `/turno` 480 px, onboarding 520 px, panel 680 px por columna
  (Inicio y Mi sitio usan todo el ancho, hasta 1200 px).
- Panel en escritorio: barra lateral angosta (92 px, ícono + nombre) y arriba el buscador global. En el celu, barra de abajo con 5.

## Componentes (`ui.tsx`)

- `Button`: `primario` (tinta), `acento` (uno por flujo), `secundario` (blanco con borde), `fantasma`, `peligro`.
  Cargando: spinner adentro sin cambiar el ancho.
- `IconButton`: cuadrado de 44 px, siempre con `label`.
- `WhatsAppButton`: todo link a un chat de WhatsApp. Verde `whatsapp`, texto blanco y el logo; `soloIcono` para el cuadrado.
- `Field` + `Input` / `Textarea` / `MoneyInput`: label arriba, ayuda o error abajo. Foco: borde tinta + halo suave.
- `Img`: fotos subidas por el negocio. `Seccion`: encabezado con ícono 3D (Ajustes).
- `Segmented`: para 2–3 opciones excluyentes (período, forma de pago, tipo de cliente).
- `Chip`: opciones sueltas (servicios, profesionales).
- `Toggle`: `role="switch"`, 52×32.
- `Card`, `PageHeader`, `Money`, `Avatar` (iniciales con tinte según el nombre), `StatusPill` (punto + texto).
- Marca de la plataforma: `components/marca.tsx` (`Isotipo`, `Wordmark`, `Marca`, `MarcaLink`). Es el único lugar donde se dibuja el logo.
- `Sheet`: sube desde abajo en el celu, centrada en escritorio; el botón principal va fijo en `footer`.
- `Empty`, `FullMessage`: siempre con ícono 3D, una frase humana y, si se puede, una acción.
- `Skeleton` / `SkeletonRows`: en cargas de contenido. Spinner solo adentro de botones.

## Web del negocio y Mi sitio

- `/r/<slug>` es una página completa: barra fija (marca de la plataforma, anclas, Mis turnos, Reservar), portada y secciones
  (Servicios, Galería, Equipo, Ubicación, Contacto). La reserva se abre encima (`Reserva`): pantalla completa en el celu, ventana en escritorio.
- Arriba a la izquierda va **la marca de la plataforma** (`MarcaLink`, lleva a la landing), también en `/turno` y `/tarjeta`. El negocio
  (logo, nombre, fotos) va en el contenido: su logo aparece en la portada (se puede apagar: `portada.logo`).
- Con las reservas apagadas o el plan vencido, la portada dice "No está tomando reservas online" y los botones pasan a WhatsApp.
- Lo que se personaliza vive en `businesses.site` (ver `Sitio` en `src/lib/sitio.ts`): tema, orden y secciones ocultas,
  composición de cada sección y textos. El color va aparte, en `brand_color`.
- Temas: `tema-claro`, `tema-oscuro`, `tema-clasico` (clases en `globals.css` que pisan los tokens). Los títulos usan `titular`,
  que toma la tipografía del tema (serif en Clásico). Un tema nuevo = una clase con tokens + una entrada en `TEMAS`.
- Sin fotos: la portada es un bloque del color de marca con el ícono 3D del rubro (o el logo). Nunca un hueco gris.
- Editor (`/panel/sitio/`): modos Editar · Tema · Organizar, deshacer/rehacer, vista previa real en un iframe que recibe
  el borrador por `postMessage`. Nada se publica hasta tocar Guardar (un solo botón naranja).

- Lo que se edita por sección (todo en `businesses.site`): composición, textos (`superior`, `titulo`, `descripcion`, `boton`),
  qué se muestra (`off`: lista de elementos apagados, ver `PARTES[parte].opciones`), servicios (`servicios.orden` / `.ocultos`)
  y el encuadre de la portada (`encuadre`, en %). Un elemento nuevo que se pueda apagar = una opción en `PARTES` + `ve(sitio, parte, opcion)` en la web.
- El panel del editor va en bloques (`Bloque`: tarjeta con eyebrow) e inputs de 44 px: Composición · Textos · Qué se muestra · el contenido de esa sección.
- Vista previa (`components/editor/vista-previa.tsx`): al costado desde 768 px; en el celu, pantalla completa. El tamaño sale del ancho medido
  y del alto de la ventana (nunca del contenedor). Mientras carga, esqueleto; si la página no avisa en 6 s se recarga sola y después ofrece reintentar.
  Tocar una sección en la vista previa la abre en el panel (borde naranja = sección abierta: es interfaz del editor, no del sitio).

## Agenda en grilla

- `components/agenda-grilla.tsx`. Una columna por profesional (Día) o por día (Semana); 80 px por hora (15 min = 20 px), horas a la izquierda.
- Turno = bloque con borde izquierdo de 3 px y fondo suave según estado: a confirmar (acento / alerta-suave), confirmado (ok / ok-suave),
  atendido (tinta-3 / hueso-2), no vino (gris, tachado), cancelado (punteado, solo si se piden). Primera línea: hora + cliente; segunda: servicio.
- Fuera de horario y recesos: fondo `hueso-2` liso. Bloqueos: rayado diagonal con candado. "Ahora": línea naranja de 2 px y la hora en una pastilla.
- Tocar un hueco abre "Nuevo turno" con esa hora y esa persona. En el celu se ve una persona por vez (chips o deslizando).
- Horas en los ajustes: `select` de a 15 min en 24 h (no `input type="time"`: en algunos navegadores muestra a. m. / p. m. y se corta).

## Roles

- `useBusiness()` da `rol`, `gestor` (dueño o encargado) y `proId`. El profesional ve Inicio, Agenda, Caja ("Tus cobros"), Clientes y Mi cuenta;
  nada de gastos, caja total, Ajustes ni Mi sitio. La base lo respalda con RLS (0003): la interfaz no es la única barrera.
- Etiqueta de rol: pastilla de 24 px (dueño en tinta, el resto en hueso-2).

## Gráficos

Componentes en `components/graficos.tsx` (SVG propio, sin librerías): `Tendencia` (línea por día), `BarrasH` (ranking), `Reparto`
(barra partida con leyenda), `Aro` (un porcentaje) y `Delta` (cambio contra el período anterior: verde si mejora, rojo si empeora).
Si se compara con el período anterior, ese va punteado y en `gris`, con leyenda. Las partes de un reparto usan la escala neutra
(`tinta`, `tinta-3`, `gris`), nunca naranja ni colores de estado, y siempre con su número al lado.

Una sola serie, en `tinta`. Barras finas con punta redondeada de 4 px apoyadas en la base, 2 px entre barras,
grilla punteada en `linea`, ejes en `tinta-3`. El valor se ve al pasar el mouse o con foco (cada barra tiene su `aria-label`).
Nada de dos ejes ni colores por barra.

## Modo oscuro

- Panel, admin, `/ingresar`, `/onboarding` y `/ayuda` (`CON_TEMA` en `lib/tema.ts`). `html.oscuro` pisa los tokens en `globals.css`; lo pone
  `Tema` según Mi cuenta → Apariencia (Automático / Claro / Oscuro, guardado en `localStorage.tema`; sin nada guardado sigue al sistema).
  La landing, la web pública, `/turno` y `/tarjeta` no cambian: la web usa los temas del negocio.
- Texto sobre un fondo `tinta`: `text-sobre` (blanco en claro, tinta en oscuro). Nunca `bg-tinta text-white`.
- Superficies: `bg-tarjeta`, nunca `bg-white` (salvo detrás de un QR). Velos sobre fotos y hojas: `bg-black/50–70`.
- La tarjeta oscura (`tarjeta-tinta`) usa `--color-noche` y sigue con texto blanco en los dos modos.

## Caja, sueldos y sellos

- Cobro anulado: tachado y apagado, con "Anulado: motivo". No suma en ningún total.
- Diferencia de caja (`Diferencia`): pastilla verde si cierra justo, alerta si sobra, roja si falta.
- Tarjeta de sellos (`components/sellos.tsx`): fondo `marca`, sellos redondos (check = puesto, regalo = premio intermedio, trofeo = final).
- Formularios nuevos: `Stepper` (− / +), `PctInput`, `Select`, `Aviso`, `Volver`.

## Planes, sedes y avisos

- `useBusiness()` da `plan` (suscripción con su `estado`: prueba · activo · en_mora · baja · vencido · suspendido), `lectura` (vencido o suspendido),
  `sedes` y `admin`. Si la base todavía no tiene la migración 0005, `plan` es null y nada de esto aparece.
- Cartel del plan (`AvisoPlan`): arriba del contenido, suave. Alerta cuando faltan 3 días o menos o no se pudo cobrar; rojo suave, fijo y con el
  botón naranja "Activar mi plan" cuando venció. En solo lectura las escrituras se frenan antes de salir (`soloLectura` en `lib/supabase.ts`).
- Estado del plan: pastilla `ESTADO_PLAN` (prueba en cielo, activo en ok, pago pendiente en alerta, vencido y suspendido en mal).
- Tarjetas de plan: borde tinta de 1.5 px en el elegido; el naranja es solo para "Activar y pagar" / "Pagar".
- Campanita (`Campana`): botón de 44 px con borde; contador naranja. En escritorio abre un panel flotante de 388 px; en el celu, una hoja.
  Cada aviso: baldosa de 40 px con ícono lucide según el tipo, título, detalle y hace cuánto; punto naranja = sin leer.
- Selector de sede (`SelectorSede`): solo si la cuenta está en más de una. Cambiar de sede recarga el panel en Inicio.

## Admin de la plataforma (`/admin`)

- Más denso que el panel (Stripe / Linear): barra lateral de 232 px con texto, tarjetas `Panel` de 18 px de radio con título en mayúsculas chicas,
  tabla en escritorio y filas-tarjeta en el celu, números tabulares, filtros de 44 px. Una sola tarjeta oscura: el MRR.
- Piezas en `components/admin.tsx`: `Panel`, `Dato`, `EstadoPlan`, `LogoNegocio`, `Barras` (conteos por semana).
- Para quien no es admin la ruta "no existe" (mensaje de página no encontrada). La barrera real son las funciones `admin_*` de la base.

## Íconos

- Interfaz: lucide, 16–20 px, trazo 1.9 (2.3 si está activo).
- Con onda: **Fluent Emoji 3D** (MIT) en `public/rubros/`, vía `<Icon3D>`.
  - Rubros: `rubroIcon(id)` de `src/lib/rubros.ts`. Aparecen en el onboarding, la cabecera del panel,
    la web pública y la landing.
  - Interfaz: mapa `ICONO` (estados vacíos, bienvenida, pasos del onboarding, accesos rápidos, secciones de Ajustes).
  - Tamaños: 22–30 px dentro de una baldosa hueso; 40–60 px sueltos; 64–104 px como protagonista.
  - Uno protagonista por bloque. No van como decoración repetida en cada fila de una lista larga del panel.

## Estados

| Estado del turno | Pastilla |
|---|---|
| reservado | "A confirmar" (alerta) |
| confirmado | "Confirmado" (ok) |
| completado | "Atendido" (neutro) |
| no_asistio | "No vino" (neutro apagado) |
| cancelado | "Cancelado" (mal) |

- En vivo: Inicio, Agenda, Caja y Clientes se actualizan solos con `useLive` (Supabase Realtime). Cuando entra una reserva
  desde la web aparece un toast: "Nueva reserva: Juan" + día, hora y servicio.

- Seleccionado: borde tinta de 1.5 px (+ check naranja en tarjetas de elección). Chips y días: fondo tinta.
- Deshabilitado: 40 % de opacidad. Error: texto `mal` sobre `mal-suave`, con `role="alert"`.
- Foco de teclado: contorno tinta de 2 px, visible en todo.

## Motion

Sutil y rápido. Curva única `--ease-salida` (cubic-bezier(.22, 1, .36, 1)).

- Apretar: `scale(.97)` en botones y tarjetas, `.9` en íconos y días. 150 ms.
- Entradas: `animate-sube` (420 ms) para bloques; `escalona` + `--i` para listas de opciones; `animate-aparece` para contenido que llega.
- Hojas: 300 ms, suben desde abajo (celu) o aparecen con leve escala (escritorio).
- Festejo: `animate-pop` en confirmaciones. `animate-flota` solo en el ícono protagonista.
- `prefers-reduced-motion` apaga todo.

### Web pública del negocio

Premium y sutil, nunca cargado. Solo CSS + un `IntersectionObserver`; todo cuelga de `.con-motion` (se pone solo sin "reducir movimiento").

- Portada: el texto entra escalonado (`hero-in` + `--i`, 80 ms entre líneas) y la foto con un zoom que se asienta (`hero-foto`, 1.08 → 1 en 1.5 s).
  Parallax leve de la foto con `animation-timeline: view()` (sin JS; donde no existe, no hay parallax).
- Al hacer scroll: lo que lleva `data-rev` aparece una vez al entrar en pantalla (fade + 18 px; `data-rev="zoom"` para fotos y la banda de contacto).
  Se pone con `{...rev(i)}`; `i` escalona 60 ms. Las listas dentro de una tarjeta entran como un bloque; las grillas, ítem por ítem.
- Las entradas usan `animation-fill-mode: backwards`: al terminar no dejan nada pisado, así el hover (levantar 2 px, zoom de la foto) y el press
  (`scale .97–.98`) siguen andando.
- Reserva: cada paso entra desde el lado hacia el que se avanza (`paso-entra` / `paso-vuelve`, 360 ms) y la barra de avance se llena.
- Al confirmar: `Confeti` (canvas liviano, ~70 papelitos con el color del negocio, menos de 2 s, una sola vez).

## Voz

Castellano rioplatense con voseo, corto y concreto: "Elegí", "Cargá", "Te debe", "Hoy todavía no cobraste nada".
Sin tecnicismos ni signos de más. Los errores dicen qué pasó y qué hacer.
