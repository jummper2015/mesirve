# MESIRVE — Estado del proyecto

Actualizado: 2026-12-08 · Fase actual: **8C (puntos, referidos y gestores)** · MVP: 3 semanas

**Contexto fijo del negocio (no cambiar sin confirmación):**

- Opera en **Cuba**, provincia de **Granma**, base en el municipio de **Manzanillo**.
- Se entrega en cualquier municipio de Granma; **fuera de Granma no hay entrega**.
- Pagos desde Europa se cobran en **EUR**; no se ofrece **GBP** (libras esterlinas).
- El comprador paga desde el exterior; el receptor está en Granma.
- El catálogo **no se hardcodea**: el admin debe poder crear categorías nuevas y asignarles productos, sin tocar código ni redeploy.

## Fase 0 — Diseño y contenido · 45%

- [x] Dirección visual aprobada (reinterpretación, no copia de la plantilla)
- [x] Tokens: color, tipografía, radios, sombras, motion
- [x] Tipografía: Fraunces (display) + Geist (UI)
- [x] Inventario de pantallas: 32 tienda / 18 admin
- [x] Inventario de componentes
- [x] Catálogo base de 200 productos en 11 categorías (revisión del cliente pendiente)
- [ ] Fotos reales con guía (0/200)
- [ ] Zonas y tarifas definitivas (el panel ya permite editarlas; faltan datos del cliente)
- [x] Datos de cobro por método editables (faltan los datos reales)
- [x] Franjas y capacidad editables (faltan horarios y capacidad reales)
- [x] Diseño del panel admin
- [ ] Prototipo navegable aprobado

## Fase 1 — Tienda pública · 60%

- [x] Scaffold Next 16 + TS + Tailwind v4
- [x] Design system en código (tokens + Button + Price + DishArt + Cloche)
- [x] i18n es/en con detección por ruta
- [x] Layout: header sticky, footer, bottom nav de 5 tabs
- [x] Selector de moneda funcional (5 monedas, tasas desde `fx_rates`)
- [x] Home: hero, combos, builder, disponibles, categorías, cómo funciona, zonas, puntos (Fase 7A la convierte en home curado)
- [x] Home conectada a Supabase (productos, combos, categorías, zonas y tasas reales)
- [x] Metadatos, Open Graph, theme color
- [x] 10 rutas placeholder sin enlaces muertos
- [x] Catálogo real con filtros y búsqueda
- [x] Ficha de producto `/catalogo/[slug]` con variantes, modificadores, cantidad y CTA a WhatsApp
- [x] Tarjetas del catálogo y home enlazan a la ficha
- [x] Página de combos: combos de la casa + constructor por espacios con precio fijo y CTA a WhatsApp
- [x] Ficha de producto con favorito, precio de oferta y «También te puede gustar» (misma categoría primero)
- [x] Favoritos por dispositivo (`localStorage`) con corazón en tarjetas y ficha, y página `/favoritos` (Fase 7B añade sincronización con la cuenta)
- [x] Ofertas: `compare_at_price_usd_cents` muestra −% y precio anterior; sección «Ofertas» en la home
- [x] Fotos de producto: carga desde el backoffice a Supabase Storage y `DishImage` con respaldo `DishArt`
- [x] Página `/zonas` con las tarifas activas desde la base y CTA a WhatsApp
- [x] Página `/como-funciona` con pasos, métodos activos, zonas y preguntas frecuentes
- [x] Página `/contacto` con WhatsApp, ayuda de pedido y enlaces a zonas y cómo funciona
- [x] PWA (manifest, iconos, service worker, instalación y modo offline)
- [ ] Fotos reales (sustituir `DishArt` en el catálogo)

## Fase 2 — Carrito y checkout · 85%

- [x] Carrito persistente (`localStorage`) con contador en el header
- [x] Agregar producto con variante, modificadores y cantidad
- [x] Agregar combos de la casa y combos armados por espacios
- [x] Página `/carrito`: líneas, cantidades, quitar, vaciar, resumen y estado vacío
- [x] Pedido por WhatsApp con el contenido completo del carrito (respaldo)
- [x] Checkout `/finalizar`: pagador (extranjero) y receptor (Granma) en la misma vista, por pasos
- [x] Zona, franja horaria con cupo y costo de envío en el total
- [x] Mapa para fijar la ubicación exacta de entrega (Leaflet + OpenStreetMap + búsqueda Nominatim)
- [x] Crear pedido en la base (`orders`, `order_items`, `payments`, `order_events`) con `fx_rate_used` y precios congelados
- [x] Recálculo de precios en el servidor (no se confía en el cliente) y código `MS-AAAA-NNNNNN`
- [x] Página de seguimiento `/pedido/[id]`: estado, línea de tiempo, mapa, pago e instrucciones
- [x] Moneda del pedido = moneda del método de pago; importe exacto con la tasa del día
- [x] Revisión de pago por el admin (Fase 3)
- [x] Actualización de estados desde el backoffice (Fase 5)

## Fase 3 — Pagos y conciliación · 70%

- [x] Bucket privado `payment-proofs` con RLS: `anon` solo inserta, `authenticated` lee y borra
- [x] Subida de comprobante desde `/pedido/[id]`: imagen (JPG/PNG/WebP) o PDF hasta 5 MB, o hash de transacción cripto
- [x] Validación en cliente y servidor (tipo, tamaño, referencia, hash duplicado) y mensajes traducidos
- [x] El pedido pasa a `pago_en_revisión` y se registra el evento en `order_events`
- [x] Login de admin con Supabase Auth + `profiles.is_admin`, fuera de next-intl (backoffice en español)
- [x] Bandeja `/admin/pedidos`: filtros por estado, búsqueda por código/cliente, contadores
- [x] Detalle `/admin/pedidos/[id]`: comprobante firmado, pagador, receptor, mapa, ítems, totales e historial
- [x] Aprobar pago, rechazar con motivo visible, avanzar estados y cancelar
- [x] El cliente ve el rechazo y puede volver a subir el comprobante
- [x] Flujo E2E verificado con `MS-2026-000001`: subida → rechazo → re-subida → aprobación → `en_ruta` → `entregado`
- [ ] Notificaciones por email (Resend) y Telegram al admin
- [ ] Datos reales de cobro por método
- [ ] Aviso al cliente cuando cambia el estado (hoy requiere refrescar)

## Fase 4 — Puntos, referidos y gestores · implementada en Fase 8C

- [x] Configuración de puntos: 1 punto por USD, 100 puntos = 1 USD y mínimo de canje de 100 puntos.
- [x] Libro de puntos (`points_ledger`) con saldo por cliente y movimientos inmutables: compra, referido, canje, devolución y ajuste.
- [x] Acreditar puntos cuando el pedido pasa a `delivered`, no al pagar, para no premiar pedidos cancelados o rechazados.
- [x] Enlace de referido único por cliente (`MS-XXXXXX`); el nuevo comprador queda vinculado al referidor al registrarse con `?ref=`.
- [x] Puntos recurrentes para el referidor cuando su referido compre; aviso al referidor y al admin con el monto acreditado.
- [x] Sección `/cuenta/puntos`: saldo, historial, enlace de referido, cómo canjear y estado de solicitudes.
- [x] Canje de cliente en el checkout como descuento automático, con bloqueo del perfil y recálculo en servidor.
- [x] Tipo de cuenta `gestor`: enlace propio, puntos, canje directo con el admin y compra bloqueada.
- [x] Panel de gestor: enlace, referidos, puntos, solicitud de canje y campañas de marketing.
- [x] Campañas de marketing creadas por gestores con aprobación, pausa o rechazo del admin.
- [x] Panel admin de puntos: saldos, canjes pendientes e historial de canjes.
- [ ] Reglas antifraude: un referido por cuenta/dispositivo, sin auto-referido y revisión de canjes anómalos.
- [ ] Ajustes manuales desde el panel admin con auditoría dedicada (hoy se hacen por SQL).

### Reglas de Fase 4 aplicadas en Fase 8C

1. Los puntos se acreditan al entregar, nunca al aprobar el pago.
2. El referidor recibe el 10 % de los puntos de cada compra de su referido, no solo la primera.
3. El cliente canjea en el checkout; el gestor solicita el canje y el admin lo aprueba o rechaza.
4. El gestor propone campañas; el admin las aprueba, pausa o rechaza antes de usarlas.
5. Al rechazar o cancelar un pedido se devuelven automáticamente los puntos canjeados, de forma idempotente.

## Fase 5 — Backoffice · 100%

- [x] Login de admin único (rol `is_admin`)
- [x] CRUD de categorías: slug único, nombre es/en, orden, activa
- [x] CRUD de productos: categoría, nombre/descripción es/en, precio, imagen, disponibilidad, máximo por pedido, orden
- [x] Foto del producto: subida a `product-images` (4 MB, JPG/PNG/WebP/AVIF), vista previa y alternativa por URL
- [x] Precio anterior para ofertas con validación (debe superar el precio actual)
- [x] Bandeja `/admin/catalogo` con búsqueda, filtro por categoría y por estado (disponible/agotado/oculto)
- [x] Alta y edición con validación en servidor: slug duplicado, precio inválido, nombre vacío, números fuera de rango
- [x] Archivar sin borrar: `isActive` oculta, `isAvailable` marca agotado; una categoría inactiva oculta sus productos
- [x] Botones rápidos «Agotar/Reponer» y «Activar/Desactivar» en las listas
- [x] Importación masiva CSV con plantilla, vista previa, validación por fila y escritura atómica (hasta 500 productos)
- [x] Catálogo base de 200 productos importado por CSV (195 creados, 5 actualizados)
- [x] Panel de operación `/admin/operacion` con resumen, avisos y accesos a tarifas, zonas, franjas y pagos
- [x] Tarifas de cambio manuales: alta/actualización por moneda y fecha, historial y tasa vigente
- [x] Zonas de entrega: tarifa, orden y activar/desactivar; sin borrado destructivo
- [x] Franjas de entrega: fecha, horario, capacidad, ocupación y activar/desactivar
- [x] Métodos de pago: etiquetas, proveedor, moneda, país, instrucciones, datos de cobro, comprobante y orden
- [x] Datos de cobro visibles en el seguimiento del pedido en español e inglés

## Fase 6 — Endurecimiento y lanzamiento · 70%

- [x] SEO técnico: `robots.txt`, sitemap bilingüe, canonical/hreflang y JSON-LD de producto, organización y breadcrumbs
- [x] Metadatos por página: home, catálogo, categoría, producto y combos; búsquedas internas con `noindex`
- [x] Estados de error con reintento en tienda y admin, más un error global bilingüe
- [x] Skeletons de carga para tienda, catálogo, ficha de producto y panel
- [x] Cabeceras de seguridad base y HSTS solo en producción
- [x] Health check `/api/health` para uptime y smoke test de despliegue
- [x] Content Security Policy base con Supabase, mapas y PWA
- [ ] CSP con nonce estricto (hoy usa `unsafe-inline` para la hidratación de Next)
- [x] Geocoding de direcciones requiere sesión de cliente (anti-abuso de Nominatim)
- [x] Freno anti-spam en creación de pedidos (5 pedidos activos por cuenta cada 10 min)
- [ ] Rate limiting en comprobantes y geocoding por IP/cuenta
- [ ] Sentry (falta DSN) y alertas
- [x] CI de typecheck, lint, tests y build en GitHub Actions (`.github/workflows/ci.yml`)
- [x] Tests unitarios de lógica pura con Vitest (24 casos)
- [ ] Tests E2E con Playwright (requiere entorno de staging)
- [x] Checklist de despliegue y rollback en `docs/despliegue.md`

## Fase 7 — Experiencia de app, cuentas y compra autenticada

Objetivo: acercar MESIRVE a las imágenes de referencia (una app de delivery móvil) sin perder la identidad editorial de la marca. La referencia se adapta; no se copia.

### Fase 7A — Diseño de app y home curado · 90%

- [x] Home curado: 8 productos populares con foto primero; el catálogo completo queda en `/catalogo`.
- [x] Combos como sección destacada del home y banner de acceso en el catálogo.
- [x] Categorías con iconos (`categories.icon`) en home y chips del catálogo; iconos cargados en dev.
- [x] Header móvil con ubicación (Granma), cuenta y carrito; pill de ubicación también en desktop.
- [x] Bottom nav: Inicio, Catálogo, Pedidos, Favoritos, Cuenta.
- [x] Buscador visible en home; búsquedas populares y recientes en catálogo (`localStorage`).
- [x] Tarjetas image-first y CTA fijo en ficha de producto y carrito en móvil.
- [x] Estados vacíos/carga existentes, revisados con el nuevo shell móvil.
- [ ] Fotos reales de producto y combos (0/200) — bloqueo del cliente.
- [x] Responsive móvil y safe-area verificados con el nuevo bottom nav y las barras fijas.

### Fase 7B — Cuentas de cliente y compra autenticada · 80%

- [x] Registro con email/contraseña probado en producción. `Confirm email` está OFF temporalmente porque no hay dominio/SMTP; al configurar Resend, activarlo y volver a probar el código de 6 dígitos.
- [x] Login social solo con Google (flujo OAuth listo; botón desactivado con `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=false` hasta configurar credenciales).
- [x] Recuperación de contraseña: el enlace de login abre WhatsApp mientras no haya SMTP; el formulario por email queda para cuando se configure Resend.
- [x] Acceso directo al panel de administración desde `/cuenta` cuando el perfil tiene `is_admin`.
- [x] Perfil de cliente creado automáticamente al registrarse (`profiles` + trigger).
- [x] `/cuenta`: perfil editable, favoritos y cerrar sesión.
- [x] `/pedidos`: historial con tabs (todos, en curso, entregados, cerrados), detalle y repetir pedido (rellena el carrito y el checkout revalida precios).
- [x] Checkout exige sesión: se puede navegar como invitado, pero no comprar.
- [x] `orders.profile_id` se asigna al crear el pedido autenticado.
- [x] Favoritos locales (`mesirve.favorites.v1`) se sincronizan al iniciar sesión.
- [x] Políticas RLS para que cada cliente solo vea sus pedidos, direcciones y favoritos.
- [x] Términos y privacidad bilingües en borrador; falta revisión legal.
- [ ] Plantillas de email: verificación, recuperación y confirmación de pedido.
- [ ] Configurar Google OAuth y SMTP/Resend en Supabase.
- [ ] Direcciones guardadas y precarga de checkout desde ellas (la tabla y RLS existen; la UI pasa a 7D).

### Fase 7C — Catálogo operado, empaques y reseñas · 85%

- [x] Bebidas comprables por unidad, caja o cesto; la unidad usa el precio base y cada caja/cesto guarda un precio total especial y sus unidades.
- [x] El pedido guarda `packaging_id` y una copia del nombre/unidades para que el detalle histórico no dependa del catálogo actual.
- [x] Admin de cajas/cestos por producto: crear, editar, activar/desactivar, ordenar y eliminar.
- [x] Categorías con descripción bilingüe y portada administrable; hero de categoría en `/catalogo?categoria=slug`.
- [x] Portada de categoría con respaldo automático en la primera foto visible de la categoría; si no hay foto, arte de la casa.
- [x] Catálogo móvil en dos columnas y tarjetas con precio, oferta y reseñas reales.
- [x] Home muestra las tasas del día debajo del hero, solo con monedas activas y la última tasa vigente.
- [x] Reseñas solo de compradores con pedido entregado que incluya el producto; una por cuenta/pedido/producto y publicación automática.
- [x] Borrado seguro: productos/categorías sin referencias se eliminan; con pedidos/productos/combos se archivan y se explica el motivo.
- [ ] Portadas y descripciones reales de cada categoría (las escribe/elige el cliente).
- [ ] Tamaños y precios reales de cajas/cestos (los define el cliente).
- [x] Typecheck, lint, tests, build y QA móvil a 390 px.

### Fase 7D — Pulido de conversión y lanzamiento · 0%

- [x] Checkout con nombre, email, teléfono y país precargados desde el perfil.
- [ ] Direcciones guardadas y selección de dirección en el checkout.
- [ ] Notificaciones reales (email/WhatsApp) si se aprueban.
- [ ] Revisión de rendimiento del home con fotos reales.
- [ ] Pruebas E2E del flujo invitado → registro → compra → seguimiento.

## Fase 8 — Comercio avanzado

### Fase 8A — Combos administrables y personalizados · 90%

- [x] Admin `/admin/combos`: listado, alta, edición, activar/ocultar, agotar/reponer y borrado seguro.
- [x] Contenido de combos de la casa: productos incluidos, cantidades y cálculo del ahorro frente a comprar por separado.
- [x] Constructor administrable: espacios, mínimos/máximos y opciones con ajuste de precio.
- [x] Extras: el cliente puede sumar productos a un combo; se cobran a precio de catálogo y respetan el máximo definido por el admin.
- [x] Combo personalizado desde el catálogo: mínimo/máximo de productos y descuento global configurable.
- [x] La ficha de combo muestra precio anterior, ahorro y desglose de lo incluido.
- [x] `createOrder()` recalcula combos, extras, combos personalizados y descuentos; nunca confía en el navegador.
- [x] Carrito, checkout, detalle de pedido y repetir pedido conservan extras y combos personalizados.
- [x] Migración `0006` y RLS de `combo_items`; reglas globales en `settings`.
- [x] Borrado seguro de productos usados en combos: se archivan y no dejan combos incompletos.
- [x] Tests de precios de combos y build de producción en verde.
- [x] Compra E2E real verificada con un combo personalizado y un combo de la casa con extra; totales y snapshots correctos.
- [x] Repetir pedido reconstruye el combo personalizado y los extras desde el snapshot.
- [ ] Cargar contenido real de los combos de la casa y fotos de combos.
- [ ] Revisar a 390 px con el catálogo completo y decidir si el selector de 200 productos necesita paginación.

### Fase 8B — Ofertas, cupones y promociones · 95%

- [x] Ofertas con fecha de inicio/fin y precio promocional por producto.
- [x] Cupones creados por el admin, con vigencia, mínimo, tope de descuento y límite de usos totales/por perfil.
- [x] Multiplicadores de puntos durante ofertas, guardados en el pedido y en cada línea.
- [x] Reglas de apilado: mejor oferta activa + un cupón + multiplicador de puntos; el servidor recalcula todo.
- [x] Sección `/ofertas` y bloques de oferta en home, catálogo y ficha; enlaces en cabecera, pie y sitemap.
- [x] Admin `/admin/ofertas` y `/admin/cupones` con alta, edición, activación y borrado seguro.
- [ ] Cupones automáticos de compra anticipada: pendientes de confirmar emisión, segmento y vigencia.

### Fase 8C — Puntos, referidos y gestores · 90%

- [x] Esquema: `profiles.is_manager`; tablas `manager_invites`, `notifications`, `campaigns` y `points_redemptions`; enums de campaña/canje y nuevos motivos del libro de puntos.
- [x] Migración `0009_careful_archangel.sql` aplicada a Supabase: 40 tablas, 43 políticas y 9 migraciones.
- [x] `src/lib/loyalty.ts` concentra las reglas puras y `src/lib/loyalty-server.ts` los códigos de referido, atribución, saldo, notificaciones y acreditaciones.
- [x] Acreditación al entregar: 1 punto por USD con el multiplicador de cada línea; 100 puntos = 1 USD; mínimo de canje de 100.
- [x] Referidos recurrentes: el referidor gana el 10 % de los puntos de cada pedido de su referido; sin bono de bienvenida para el referido.
- [x] Devolución idempotente de puntos al rechazar o cancelar un pedido, protegida por el índice único `(order_id, reason)`.
- [x] Checkout con canje de puntos después del cupón, limitado por saldo y subtotal, bloqueando la fila del perfil para evitar doble gasto.
- [x] `orders.points_redeemed` guarda puntos y centavos a la vez (1:1); el servidor vuelve a validar todo al crear el pedido.
- [x] Gestor bloqueado en `/finalizar` y en `createOrder`; su cuenta muestra el aviso y el acceso a canje/campañas.
- [x] Invitación de gestor por token de un solo uso y promoción directa de un cliente existente desde `/admin/gestores`.
- [x] Solicitud de canje del gestor desde `/cuenta/puntos`; el admin aprueba o rechaza en `/admin/puntos`; un rechazo devuelve los puntos.
- [x] Campañas propuestas por el gestor en `/cuenta/campanas`; el admin las revisa en `/admin/campanas` y las aprueba, pausa o rechaza con nota.
- [x] Notificaciones en `/cuenta/notificaciones`: puntos ganados/devueltos, referido, promoción, canje y campaña, con marcado de leídas.
- [x] E2E verificado con alta por referido, pedido entregado (+10 puntos y +1 al referidor), canje de 510 puntos (−5,10 USD) y rechazo con devolución de 510.
- [x] E2E verificado de gestor: promoción, bloqueo de checkout, solicitud de canje rechazada con devolución, campaña aprobada y notificaciones marcadas como leídas.
- [x] Los datos de prueba se eliminaron; producción queda con 0 pedidos, 0 movimientos de puntos, 0 referidos, 0 campañas y solo el admin real.
- [x] `npm run typecheck`, `npm run lint`, `npm test` (37 tests) y `npm run build` pasan.
- [ ] Reglas antifraude de referidos (un referido por cuenta/dispositivo, sin auto-referido) y revisión de canjes anómalos.
- [ ] Ajustes manuales de puntos desde el panel con auditoría dedicada.
- [ ] Uso público de las campañas aprobadas en la tienda (hoy quedan en las vistas del gestor y del admin).
- [ ] Notificaciones reales por email o WhatsApp (la campana in-app ya funciona).

### Fase 8D — Ventas, presupuesto y tasas duales · 0%

- [ ] Panel admin de ventas: ingresos, pedidos, ticket medio, productos y combos más vendidos.
- [ ] Presupuesto mensual de compras en CUP y su impacto en caja.
- [ ] Tasa USD→CUP para clientes (solo referencia/visualización) y tasa USD→CUP para el admin (costos internos), separadas.
- [ ] Registrar costo de compra por producto/lote y comparar contra el precio de venta.
- [ ] Alertas de margen bajo y de presupuesto consumido.

### Fase 8E — Cierre técnico · 40%

- [x] Migraciones y RLS de ofertas, cupones, puntos, referidos, gestores y campañas.
- [ ] Migraciones y RLS de ventas y presupuesto.
- [x] Tests unitarios de precios, descuentos y reglas de puntos.
- [ ] Tests unitarios de presupuesto y margen.
- [ ] Respaldo de producción antes de migrar y plan de rollback.
- [ ] QA de regresión de compra, admin y PWA en producción.

### Decisiones de Fase 8 por confirmar

1. Combo de la casa: precio fijo con contenido definido; extras a precio de catálogo (implementado en 8A).
2. Combo personalizado: descuento global del 10 %, mínimo 3 productos y máximo 20 (implementado en 8A; editable en admin).
3. Puntos: acreditar al entregar, 1 punto por USD y 100 puntos = 1 USD.
4. Gestores: invitación por enlace con token generado por el admin, sin contraseña temporal compartida.
5. Tasa CUP del cliente: solo referencia/visualización en la primera versión; no se cobra en CUP.
6. Presupuesto: mensual, en CUP, con costo real de compra y margen estimado por producto.
7. Cupones: creados por el admin y cupones automáticos de compra anticipada con vigencia limitada.

### Revisión de las imágenes de referencia — 2026-11-27

Las imágenes son una app de delivery móvil con home photo-first, chips de categorías, búsqueda, ficha de producto, favoritos, carrito, checkout, pago, auth, pedidos, detalle, valoraciones y mapa.

| Pantalla | Estado actual | Brecha |
|---|---|---|
| Home | Hero editorial + 200 productos + ofertas | Falta ubicación, buscador, chips con iconos, carrusel curado y no renderizar 200 |
| Categorías | Chips de texto | Falta grid de iconos/imágenes y banner de ofertas |
| Buscar | Input simple | Faltan recientes/populares, filtros y resultados con foto/tiempo |
| Producto | Ficha completa con favorito/oferta/relacionados | Faltan fotos reales y CTA fijo en móvil |
| Favoritos | `localStorage`, grid | Faltan tabs, cuenta y sincronización |
| Carrito | Funcional | Faltan fotos reales, resumen tipo app y CTA fijo |
| Checkout | Completo con mapa/zona/franja/comprobante | Faltan precarga de cuenta, direcciones guardadas y gate de sesión |
| Auth | Solo admin | Faltan registro, Google, código, recuperar contraseña |
| Cuenta | Placeholder | Falta toda la pantalla |
| Pedidos | Placeholder | Faltan lista con tabs, detalle y repetir pedido |
| Pago | Transferencia + comprobante | No se copian tarjetas, Apple Pay ni PayPal |
| Valoraciones | No existe | Fuera del MVP; Fase 4 |

**No aplica a MESIRVE:** pago con tarjeta/Apple Pay/PayPal, ratings de restaurantes, permiso GPS obligatorio y campana de notificaciones sin notificaciones reales.

### Dependencias externas de la Fase 7

| Qué | Para qué | Estado |
|---|---|---|
| Google Cloud OAuth (Client ID/Secret) | Login con Google | Pendiente del cliente |
| SMTP/Resend | Código de verificación y recuperación | `RESEND_API_KEY` vacía |
| Fotos reales (200 productos + combos) | Home y catálogo photo-first | Pendiente del cliente |
| Revisión legal | Términos y privacidad para el registro | Pendiente |
| Supabase producción | Crear admin y tablas en prod | Conectado (`llvitylrcwiwsxnjvyvv`) |
| Dominio HTTPS | Google OAuth, PWA y emails | Vercel: `https://mesirve-granma.vercel.app` |

---

## Base de datos

- [x] 40 tablas definidas en `src/db/schema.ts`
- [x] Migración `0000_slippery_nightcrawler.sql` generada
- [x] Migración `0002_dazzling_molten_man.sql`: `orders.delivery_lat/lng` para el pin de entrega
- [x] Migración `0003_fair_rhino.sql`: `products.compare_at_price_usd_cents` para ofertas
- [x] Migración `0005`: empaques, portada/descripción de categoría y reseñas
- [x] Migración `0006_minor_ultron.sql`: `combo_items` y campos de extras/descuento de combos
- [x] Migraciones `0007` y `0008`: ofertas, cupones y canjes de cupón
- [x] Migración `0009_careful_archangel.sql`: gestores, invitaciones, notificaciones, campañas y canjes de puntos
- [x] Migraciones aplicadas a Supabase (PostgreSQL 17.12, us-east-2)
- [x] Seed inicial + catálogo base importado: 200 productos, 11 categorías, 6 zonas, 6 métodos de pago y franjas de entrega
- [x] RLS configurado: 40 tablas con 43 políticas (`supabase/policies.sql`, `npm run db:policies`)

## Infraestructura

- [x] Repo git inicializado (rama `main`)
- [x] Repo en GitHub: `https://github.com/jummper2015/mesirve` (rama `main` publicada)
- [x] Proyecto Supabase `llvitylrcwiwsxnjvyvv` (región us-east-2)
- [x] `DATABASE_URL` en `.env.local` (pooler `aws-1-us-east-2`, puerto 5432)
- [ ] MCP de Supabase conectado (ref configurado, desactivado hasta tener token)
- [ ] MCP de Sentry (configurado y desactivado)
- [x] Vercel + dominio: `https://mesirve-granma.vercel.app`
- [ ] Sentry DSN

## Acceso de administrador

- Admin real: `jummper2015@gmail.com`.
- Contraseña fuerte de 24 caracteres generada y guardada en `.env.local`; no se documenta en este archivo ni se commitea.
- `scripts/seed-admin.mjs` crea/actualiza el usuario de Auth y marca `profiles.is_admin`.
- Los usuarios de prueba se eliminaron; solo queda el admin real.
- El admin ya existe en la base conectada; `npm run admin:seed` puede recrearlo o actualizar su contraseña.

---

## Bloqueos

| Qué | Quién | Desde | Impacto |
|---|---|---|---|
| Revisión del catálogo base + fotos (200) | cliente | Fase 1 | 21/200 productos con foto; 0/11 portadas de categoría |
| Zonas y tarifas reales | cliente | Fase 2 | Bloquea checkout |
| Datos de cobro por método | cliente | Fase 3 | El panel ya permite cargarlos; bloquea conciliación |
| Horarios y capacidad reales de entrega | cliente | Fase 2 | El panel ya permite editarlos; faltan valores definitivos |
| WhatsApp real | cliente | Fase 2 | Configurado: `+53 5858 3306` (`5358583306`) |
| Rastreo en vivo del courier | cliente | Fase 6 | Requiere que el courier comparta GPS desde su teléfono |
| Token de Vercel | cliente | Fase 8C | El token actual devuelve 403; bloquea el despliegue de 8A–8C |
| Google OAuth (Client ID/Secret) | cliente | Fase 7B | Sin credenciales no se puede probar el login con Google |
| SMTP/Resend | cliente | Fase 7B | Sin proveedor no se envían códigos de verificación |
| Revisión legal de términos y privacidad | cliente | Fase 7B | Bloquea el consentimiento del registro |

## Decisiones registradas

| Fecha | Decisión |
|---|---|
| 2026-11-18 | Comprador ≠ receptor; puntos al que paga |
| 2026-11-18 | 1 punto por USD; 100 puntos = 1 USD |
| 2026-11-18 | Precio base USD, tasa manual diaria, sin margen |
| 2026-11-18 | Pago manual con comprobante + aprobación del admin |
| 2026-11-18 | Email verificado; teléfono validado en la entrega |
| 2026-11-18 | MVP sin puntos; puntos y referidos en Fase 4 |
| 2026-11-18 | Fraunces + Geist; arco de plato como elemento firma |
| 2026-11-18 | Navegación de 5 tabs con Combos destacado (superada 2026-11-27: Combos pasa a sección y Cuenta entra al nav) |
| 2026-11-18 | Admin se diseña en Fase 0 |
| 2026-11-19 | `DATABASE_URL` usa el pooler de **sesión** (puerto 5432) en local; el de transacción (6543) daba `statement timeout` intermitente |
| 2026-11-19 | `postgres` fijado en 3.4.9: la 4.x se cuelga con Drizzle 0.45 |
| 2026-11-19 | `serverExternalPackages: ["postgres"]` en `next.config.ts`: Turbopack rompía el driver al empaquetarlo |
| 2026-11-19 | Cobertura limitada a la provincia de Granma; base en Manzanillo |
| 2026-11-19 | Pagos europeos en EUR; GBP fuera del selector y de `currencies`/`fx_rates` |
| 2026-11-19 | El admin crea categorías y productos; `categories.slug` es único y las páginas públicas leen de la base |
| 2026-11-22 | Mapa con Leaflet + OpenStreetMap (sin API key ni tarjeta) y búsqueda acotada a Granma vía Nominatim |
| 2026-11-22 | El pin de entrega se guarda en `orders.delivery_lat/lng` (migración `0002`) |
| 2026-11-22 | La moneda del pedido es la del método de pago elegido; el importe se congela con la tasa del día |
| 2026-11-22 | Los precios se recalculan siempre en el servidor; el carrito del cliente es solo una vista previa |
| 2026-11-22 | Seguimiento por estados en `/pedido/[id]` (uuid no adivinable) con refresco automático cada 45 s |
| 2026-11-23 | `/admin` queda fuera de next-intl; el backoffice es solo en español y usa su propio layout raíz |
| 2026-11-23 | La sesión de admin se apoya en Supabase Auth y se valida contra `profiles.is_admin` en cada request |
| 2026-11-23 | Comprobantes en bucket privado: el cliente sube con la anon key y el admin los ve con URLs firmadas |
| 2026-11-23 | Sin `SUPABASE_SERVICE_ROLE_KEY`: bucket y políticas se provisionan por SQL con el rol `postgres` |
| 2026-11-23 | Un rechazo no cancela el pedido: el cliente puede re-subir y vuelve a `pago_en_revisión` |
| 2026-11-23 | Carrito y moneda usan `useSyncExternalStore` sobre `localStorage` (sin efectos con setState ni renders en cascada) |
| 2026-11-23 | El catálogo se edita en `/admin/catalogo` y `/admin/categorias`; crear redirige a la ficha con aviso y editar confirma «Cambios guardados» |
| 2026-11-23 | No se borran categorías ni productos (los pedidos los referencian): se archivan con `isActive`; `isAvailable` solo marca agotado |
| 2026-11-23 | Una categoría inactiva deja de listarse y sus productos se ocultan de la tienda y de su ficha |
| 2026-11-24 | Fotos en bucket público `product-images`; la URL se guarda en `products.image_url` y se renderiza con `<img>` para aceptar también URLs externas |
| 2026-11-24 | Los favoritos son del dispositivo (`localStorage`, clave `mesirve.favorites.v1`): no hay cuentas de comprador en el MVP (superada 2026-11-27: habrá cuentas de cliente y los favoritos se sincronizan al iniciar sesión) |
| 2026-11-24 | Una oferta es `compare_at_price_usd_cents` mayor que el precio actual; el descuento se calcula, no se guarda |
| 2026-11-24 | Similares: misma categoría primero y se completa con otros productos visibles, sin repetir el actual (máximo 3) |
| 2026-11-24 | Importación masiva por CSV (Excel guarda como CSV UTF-8): `nombre_es` y `precio_usd` son obligatorias; el `slug` identifica y actualiza, y si falta se genera del nombre |
| 2026-11-24 | La importación valida todas las filas antes de escribir y guarda en una sola transacción: una fila mala no deja cambios a medias |
| 2026-11-24 | Al actualizar solo se tocan las columnas presentes en el CSV; una celda vacía borra el valor nullable o vuelve a «sí» en disponible/activo |
| 2026-11-24 | Catálogo base de 200 productos en 11 categorías, generado como CSV editable (`data/catalogo-mesirve-200.csv`); las fotos se suben después y el CSV omite `imagen_url` para no borrarlas al reimportar |
| 2026-11-25 | PWA: service worker propio en `public/sw.js`, registro solo en producción y navegaciones públicas con red primero y pantalla offline; backoffice, API, checkout, pedidos y cuenta nunca se cachean |
| 2026-11-25 | El panel de operación edita tasas, zonas, franjas y métodos de pago sin SQL; no se borran registros referenciados, se activan/desactivan |
| 2026-11-25 | Las tasas se guardan por moneda y fecha; la tienda usa la más reciente con fecha de hoy o anterior, así se puede programar una tasa futura |
| 2026-11-26 | `NEXT_PUBLIC_SITE_URL` define metadataBase, canonical, sitemap y robots; si falta se usa `https://mesirve.com` |
| 2026-11-26 | El layout ya no fija un canonical global: cada página declara el suyo para no marcar todo el sitio como la home |
| 2026-11-26 | El sitemap se genera desde el catálogo con revalidación de 1 h; si Supabase falla conserva home, catálogo y combos |
| 2026-11-26 | Cabeceras de seguridad base con HSTS solo en producción; la CSP con nonce queda pendiente |
| 2026-11-26 | `/api/health` responde 200/503 sin exponer credenciales ni el error interno |
| 2026-11-27 | Se mantiene la identidad editorial MESIRVE con Fraunces; las imágenes de referencia se adaptan, no se copian |
| 2026-11-27 | Bottom nav: Inicio, Catálogo, Pedidos, Favoritos, Cuenta. Combos pasa a sección destacada del home y del catálogo |
| 2026-11-27 | Navegación como invitado permitida; compra y checkout requieren cuenta registrada |
| 2026-11-27 | Los favoritos locales se sincronizan con la cuenta al iniciar sesión |
| 2026-11-27 | Login social solo con Google; Apple queda fuera |
| 2026-11-27 | Registro de clientes con email/contraseña y verificación por código de 6 dígitos |
| 2026-11-27 | Admin real: `jummper2015@gmail.com`; la contraseña se genera y queda en `.env.local`, nunca en el repo |
| 2026-11-27 | Home curado: no renderizar los 200 productos; mostrar 8–12 destacados/populares y derivar el resto a `/catalogo` |
| 2026-11-27 | Categorías con iconos usando `categories.icon`; el catálogo mantiene chips con icono |
| 2026-11-27 | La referencia de pago con tarjeta/Apple Pay/PayPal no aplica: se mantiene transferencia + comprobante |
| 2026-11-27 | Valoraciones/reviews y permiso GPS obligatorio quedan fuera del MVP; el mapa del checkout es suficiente |
| 2026-12-07 | Combo de la casa: precio fijo y contenido administrable; el ahorro se calcula contra la suma de productos |
| 2026-12-07 | Extras de combo a precio de catálogo, con máximo por combo definido por el admin |
| 2026-12-07 | Combo personalizado: descuento global configurable (10 % inicial), mínimo 3 y máximo 20 productos |
| 2026-12-07 | Combos armables usan espacios/opciones y un descuento opcional sobre el precio construido |
| 2026-12-07 | El servidor recalcula combos, extras y descuentos; el carrito solo muestra una vista previa |
| 2026-12-08 | Puntos: 1 punto por USD, 100 puntos = 1 USD y mínimo de canje de 100; se acreditan al entregar |
| 2026-12-08 | El referidor gana el 10 % de los puntos de cada pedido de su referido, de forma recurrente |
| 2026-12-08 | El cliente canjea puntos en el checkout; el gestor solicita el canje y el admin lo aprueba o rechaza |
| 2026-12-08 | Los gestores no pueden comprar; proponen campañas y el admin las aprueba, pausa o rechaza |
| 2026-12-08 | Un rechazo o cancelación devuelve los puntos canjeados de forma idempotente |

## Notas técnicas

- `cacheComponents` y `partialPrefetching` desactivados en `next.config.ts` hasta definir estrategia de caché con datos reales.
- La home y el layout consultan Supabase (`getStorefront`, `getFxRates`), por eso todas las rutas se renderizan dinámicas (`ƒ`). Definir ISR cuando el catálogo esté cerrado.
- Cliente de base de datos perezoso y único por proceso (`globalThis`) porque Next reevalúa módulos en dev y el pooler cierra las conexiones sobrantes.
- `Price` formatea en cliente: hay un flash USD → moneda elegida en la primera carga. Se resolverá leyendo la moneda desde cookie en el servidor.
- El reloj local va ~2 h adelantado respecto a Supabase; `adjustSessionCookie` alarga `expires_at` en dev para que la sesión no caduque al instante. No quitarlo hasta sincronizar el reloj.
- El pooler de Supabase falla de forma intermitente (`ENOTFOUND`, `ECONNRESET`): una página puede dar 500 y funcionar al reintentar. No es un fallo de código.
- `npm run lint` limpio: carrito y moneda viven en stores externos leídos con `useSyncExternalStore`; la búsqueda del mapa ya no hace `setState` dentro del efecto.
- `DishArt` es arte provisional deliberado; se sustituye por fotografía real sin cambiar el layout.
- `DishImage` usa `<img>` (no `next/image`) para no tener que autorizar cada dominio de foto; las dos reglas de ESLint están silenciadas con su motivo.
- Las fotos sustituidas dejan objetos huérfanos en `product-images`; no se borran todavía para no romper filas guardadas. Limpieza pendiente.
- Los favoritos se hidratan en cliente: `/favoritos` muestra el esqueleto un instante antes de leer `localStorage`.
- La importación CSV comparte parser entre navegador y servidor (`src/lib/product-import.ts`); el servidor revalida siempre. Los productos nuevos se insertan en lote y las actualizaciones van en la misma transacción.
- La importación acepta coma, punto y coma o tabulador como separador, coma o punto decimal y BOM de Excel; máximo 500 filas y 2 MB.
- Los errores de escritura del catálogo se traducen por SQLSTATE caminando la cadena `cause` (Drizzle envuelve el error de `postgres`); un fallo desconocido se registra como `[admin-catalog] no se pudo guardar`.
- El catálogo base vive en `data/catalogo-mesirve-200.csv` (200 filas, 11 categorías, 18 ofertas); `data/categorias-mesirve.sql` crea las categorías en producción. Se importó en dev con el flujo real del admin: 195 creados y 5 actualizados.
- La PWA usa `public/sw.js` con caché versionada (`mesirve-v1-*`): `/_next/static` e iconos son caché primero, las imágenes usan stale-while-revalidate y las páginas públicas red primero. Un 5xx de navegación se trata como falta de red para mostrar la última página buena o la pantalla offline.
- El service worker se registra solo con `NODE_ENV=production`; en dev hay que registrarlo a mano desde DevTools. El manifest se sirve en `/manifest.webmanifest` y los iconos se regeneran con `npm run icons`.
- Las tasas usan el índice único `base + quote + effective_on`; el formulario hace upsert y `getFxRates` filtra `effective_on <= hoy` en La Habana para que una tasa programada no se aplique antes de tiempo.
- Los datos de cobro se guardan en `payment_methods.account_data` como `{ detailsEs, detailsEn }`; el admin los edita como texto libre y el seguimiento del pedido los muestra en el idioma del comprador.
- Zonas, franjas y métodos de pago no se borran desde el panel porque los pedidos los referencian; se activan/desactivan. El checkout filtra zonas activas, franjas activas con cupo y métodos activos.
- El checkout no ofrece franjas de hoy que ya empezaron; el panel las marca «Finalizada». `cutoff_at` puede mantener una franja abierta más allá del inicio si se define.
- El panel de operación revalida `/`, `/catalogo`, `/combos`, `/finalizar` y las rutas de operación tras cada cambio; las listas muestran pedidos por zona, ocupación de franjas y pagos por método.
- `NEXT_PUBLIC_SITE_URL` debe apuntar al dominio real en Vercel. En local es `http://localhost:3000`; por eso el canonical y el sitemap del servidor de prueba en `3100` siguen mostrando ese host.
- El sitemap se prerenderiza con revalidación de 1 h y consulta el catálogo en el build. Si Supabase falla, publica solo home, catálogo y combos en vez de devolver 500.
- `docs/despliegue.md` reúne variables de Vercel, configuración de Supabase Auth/Google/SMTP, migraciones, prueba de humo y rollback.
- La CSP se emite desde `next.config.ts`: permite Supabase, tiles de OpenStreetMap, imágenes externas del catálogo y el service worker; `upgrade-insecure-requests` solo se activa con `NEXT_PUBLIC_SITE_URL` HTTPS. El nonce estricto sigue pendiente.
- La CI de GitHub Actions compila con una base ficticia: el sitemap registra el fallo y cae a las rutas base, así el pipeline no depende de secretos. Los E2E necesitarán un entorno de staging aparte.
- Vitest corre en Node con alias `@` y cubre slugs, redirecciones seguras, códigos de auth, WhatsApp, datos de pago, fechas de La Habana, estados de pedido y el parser CSV. `npm test` también se ejecuta en CI.
- `/api/geocode` exige sesión de cliente y responde `401` sin cookie; el checkout ya exige cuenta, así que no rompe el flujo público y evita que un anónimo consuma la cuota de Nominatim.
- `createOrder` cuenta los pedidos activos de la cuenta en los últimos 10 minutos y devuelve `throttle` al llegar a 5; el checkout muestra un mensaje bilingüe. No sustituye a un rate limit distribuido, pero frena el spam básico.
- Los límites de error usan `retry()` (Next 16), no `reset()`. `global-error.tsx` no hereda estilos: usa estilos en línea y un mensaje bilingüe.
- Las cabeceras de `next.config.ts` pueden no aparecer en dev hasta reiniciar el servidor; en el build de producción se verificaron `nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`, HSTS y `X-Robots-Tag` en admin/API.
- `/api/health` consulta `select 1` y devuelve latencia y commit de Vercel; no debe cachearse.
- `/zonas` comparte `getZones` con la home: una zona desactivada desaparece de la página pública y del checkout, pero los pedidos anteriores conservan su tarifa.
- `/como-funciona` lee los métodos activos de `getCheckoutOptions`; si el admin desactiva uno, desaparece de la página sin tocar código.
- `/contacto` usa `NEXT_PUBLIC_WHATSAPP_NUMBER`; si falta, el enlace cae al número real `5358583306`.
- Los canonical de `/en` son autorreferentes (`/en/...`); `x-default` apunta a la versión española. Así Google no consolida el inglés bajo la URL española.
- `categories.icon` se renderiza en el grid del home y en los chips del catálogo con `CategoryIcon`; los 11 iconos de dev están cargados y el formulario de admin ofrece sugerencias de Lucide.
- `getStorefront()` sigue cargando el catálogo para calcular ofertas y conteos, pero la home solo pinta 8 populares y deriva el resto a `/catalogo`. Si el catálogo crece mucho, conviene añadir una consulta específica de destacados.
- `createOrder()` exige sesión y asigna `orders.profile_id`; el checkout precarga nombre, email, teléfono y país desde `profiles`.
- La tabla `favorites` y sus políticas RLS existen; `/favoritos` y `/cuenta` sincronizan el `localStorage` con la cuenta al entrar. No se sincroniza en cada página para no consultar la base en cada navegación.
- El proxy refresca la sesión de Supabase tanto en tienda como en admin; los Server Components no pueden escribir cookies.
- El registro bloquea usuarios ya autenticados para no cerrar la sesión al llamar `signUp`.
- Google OAuth está detrás de `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED`; sin credenciales el botón se muestra desactivado con un aviso, en vez de redirigir a un error crudo de Supabase. Activar solo cuando Supabase tenga Google configurado.
- La recuperación de contraseña responde siempre igual para no revelar si el email existe; el enlace vuelve por `/auth/callback` a `/cuenta/restablecer`.
- El detalle de pedido sigue siendo accesible por UUID para compartir el seguimiento con el receptor; el historial de `/pedidos` solo lista pedidos de la cuenta.
- Repetir pedido recupera la intención (producto/combo, variante y modificadores) desde `order_items`; el carrito guarda el precio histórico, pero `createOrder()` vuelve a calcular precios y disponibilidad.
- El admin real es `jummper2015@gmail.com`; la contraseña vive en `.env.local` y no debe commitearse ni documentarse en `PROGRESO.md`.
- `admin@mesirve.com` quedó desactivado como admin; se conserva el usuario de Auth para no romper referencias históricas.
- Las imágenes de referencia incluyen tarjetas/Apple Pay/PayPal y ratings que no aplican al negocio; se adaptan a transferencia + comprobante y a una tienda única.
- La Fase 7A no cambia el esquema de la base: usa `categories.icon`, `products.sort_order` y los datos ya existentes. La tabla de favoritos y el vínculo de pedidos con la cuenta son Fase 7B.
- Los empaques viven en `product_packaging` (`unit`, `box`, `basket`). La unidad sigue usando `products.price_usd_cents`; caja/cesto guardan un precio total propio y `units_per_pack`. No se calcula un descuento automático.
- `order_items.packaging_id` usa `ON DELETE SET NULL`; el nombre y las unidades se copian al pedido para conservar el historial aunque el empaque se elimine.
- Las reseñas no se inventan: solo puede escribir quien tiene un pedido `delivered` con ese producto. Se publican automáticamente y son únicas por `(profile_id, order_id, product_id)`.
- El borrado de productos/categorías es seguro: si hay pedidos, productos o combos referenciados, se archiva/desactiva; solo se borra de verdad cuando no queda ninguna referencia.
- La portada de categoría es opcional; si falta, el hero usa la primera foto visible de esa categoría y, si tampoco hay, el arte de la casa.
- La URL de categoría se mantiene en `/catalogo?categoria=slug`; no se crea una ruta nueva para no romper enlaces ni SEO.
- La tarjeta de tasas del home se coloca bajo el hero, excluye USD y solo lista monedas activas con la última tasa `effective_on <= hoy` en La Habana.
- `combo_items` guarda el contenido de los combos de la casa; el admin lo edita en `/admin/combos/[id]` y el ahorro se calcula con los precios actuales del catálogo.
- Los extras de un combo viajan en `checkoutLineSchema.comboExtras`; el servidor valida `allow_extras`, `max_extras`, disponibilidad y suma el precio de catálogo.
- Los combos personalizados viajan como `kind: "custom_combo"` con `customItems`; el descuento se lee de `settings` (`combo.custom_discount_bps`) y se aplica con `src/lib/combo-pricing.ts`.
- `order_items.combo_id` queda `NULL` en un combo personalizado; el detalle se conserva en `combo_selection` con un espacio `custom` y los totales regular/descuento.
- Al repetir un pedido, los espacios `custom`, `extras` e `included` se reconstruyen como `customItems`, `comboExtras` o se omiten del constructor; no se envían como `slotId` de UUID.
- El borrado de combos es seguro: si hay pedidos se archiva y se marca agotado; sin pedidos se elimina y se limpian las referencias del carrito.
- El selector de extras y el creador de combos usan el catálogo visible (producto, categoría y disponibilidad); no muestran productos ocultos o agotados.
- `points_ledger` es el único origen del saldo; la acreditación y la devolución usan `(order_id, reason)` como clave idempotente para que un reintento no duplique puntos.
- El canje del checkout se calcula después del cupón, se limita al saldo y al subtotal, y bloquea la fila del perfil dentro de la transacción.
- `orders.points_redeemed` guarda a la vez puntos y centavos porque la regla es 1:1; no se añadió una columna separada de descuento por puntos.
- Los gestores se promueven por email o aceptan una invitación con token de un solo uso; el trigger de perfiles impide escalar `is_admin` o `is_manager` sin pasar por el flujo del admin.
- Una campaña aprobada no se publica todavía en la tienda: las vistas de gestor y admin son el único uso actual.
- Las notificaciones son in-app y se marcan como leídas; siguen pendientes el email/WhatsApp real y el uso público de campañas.

## Bitácora — 2026-11-27

- Revisadas las 7 imágenes de referencia (`img/*.jpg`): app de delivery móvil con home photo-first, categorías, búsqueda, producto, favoritos, carrito, checkout, auth, pedidos, detalle, valoraciones y mapa.
- Documentada la Fase 7 en bloques: 7A diseño de app/home curado, 7B cuentas de cliente y compra autenticada, 7C catálogo operado/empaques/reseñas y 7D pulido y lanzamiento.
- Registradas las decisiones: Fraunces/identidad editorial, nuevo bottom nav, compra solo con cuenta, favoritos sincronizados, solo Google y admin real.
- Creado el admin real en desarrollo: `jummper2015@gmail.com`. Contraseña de 24 caracteres guardada en `.env.local`, fuera del repositorio.
- `admin@mesirve.com` quedó desactivado como admin; su usuario de Auth se conserva.
- Fase 7A implementada: home curado con 8 populares, iconos de categoría, header con ubicación/cuenta, bottom nav de 5 tabs, buscador con populares/recientes, banner de combos en catálogo y CTAs fijos en producto/carrito.
- Verificado en navegador a 1440 px y 390 px en español e inglés: home, catálogo, búsqueda, ficha de producto y carrito. `npm run typecheck`, `npm run lint` y `npm run build` pasan.
- Pendiente inmediato: fotos reales del cliente y Fase 7B (auth, cuenta, pedidos, checkout autenticado y favoritos sincronizados).

## Bitácora — 2026-11-30

- Fase 7B implementada: Supabase Auth para clientes, registro con código de 6 dígitos, Google OAuth detrás de flag, recuperación de contraseña, perfil automático, `/cuenta`, `/pedidos`, favoritos sincronizados y checkout autenticado.
- Añadida la tabla `favorites` (migración `0004`) y las políticas RLS de favoritos, perfiles, direcciones y pedidos (`npm run db:policies`, 35 políticas).
- `createOrder()` exige sesión y guarda `orders.profile_id`; los pedidos antiguos sin perfil siguen visibles por UUID.
- `/pedidos` incluye tabs, detalle y repetir pedido; el botón reconstruye las líneas desde `order_items` y el checkout revalida precios y disponibilidad.
- Términos y privacidad bilingües añadidos como borradores reales; requieren revisión legal antes de lanzar.
- Verificado en desarrollo: registro/login/logout, perfil, pedido autenticado `MS-2026-000004`, historial, favoritos, recuperación (formulario y error de contraseñas), repetir pedido y páginas en inglés. `npm run typecheck`, `npm run lint` y `npm run build` pasan.
- El registro devolvió `rate_limit` al probar el envío de código: Supabase no tiene SMTP/Resend configurado. El manejo de error se verificó, pero el email real queda pendiente.
- Google OAuth devuelve «provider is not enabled» al intentar autorizar; por eso el botón queda desactivado hasta configurar las credenciales.
- Pendiente para cerrar 7B: SMTP/Resend, Google OAuth, plantillas de email, revisión legal y direcciones guardadas (7D).
- Añadida CI de GitHub Actions con `npm ci`, typecheck, lint y build usando una base ficticia; el build no depende de secretos.
- Añadido `docs/despliegue.md` con variables de Vercel, configuración de Supabase Auth/Google/SMTP, migraciones, prueba de humo y rollback.
- Añadida CSP base con `unsafe-inline` (nonce pendiente), validada en build de producción con home, catálogo, producto, seguimiento, admin, login de cliente y service worker.
- Añadido Vitest con 24 tests unitarios de lógica pura; `npm test` se ejecuta en CI antes del build.
- Cerrado el geocoding anónimo: `/api/geocode` ahora requiere sesión de cliente y devuelve `401` con `Cache-Control: private, no-store` cuando no la hay.
- Añadido freno anti-spam a `createOrder`: máximo 5 pedidos activos por cuenta en 10 minutos, con error `throttle` traducido en español e inglés.

## Bitácora — 2026-12-03

- Migración `0005` aplicada: `product_packaging`, columnas de empaque en `order_items`, descripción/portada de categoría y tabla `reviews` (31 tablas en dev).
- Bebidas con presentaciones reales: unidad al precio base, caja y cesto con precio total especial y unidades. El selector de la ficha, el carrito, el checkout y el detalle de pedido conservan la presentación.
- `createOrder()` revalida que el empaque pertenezca al producto, esté activo y use el precio guardado del empaque; no confía en el precio del navegador.
- Admin: editor de cajas/cestos, portada y descripción de categoría, y borrado seguro en productos/categorías con confirmación.
- Catálogo: hero de categoría con portada (o primera foto de la categoría), conteo de productos y reseñas; rejilla móvil de dos columnas; tarjetas con estrellas reales.
- Home: tarjeta de tasas del día debajo del hero, con fecha de actualización y nota de referencia.
- Reseñas verificadas: formulario solo para compradores con pedido entregado; media y conteo reales; sin reseñas inventadas.
- QA en navegador a 390 px: home, categoría Bebidas, ficha de refresco con caja/cesto, carrito con presentación y flujo completo de reseña (formulario enviado, media/conteo actualizados y reseña temporal eliminada después). También se verificó el admin real: editor de empaques y formulario de categoría con portada/descripción. `npm run typecheck`, `npm run lint`, `npm test` y `npm run build` pasan.
- Pendiente de cliente: portadas/descripciones de las 11 categorías, tamaños/precios reales de cajas y cestos, fotos reales (0/200) y revisión del catálogo.
- Pendiente de infraestructura: SMTP/Resend, Google OAuth, `SUPABASE_SERVICE_ROLE_KEY`, revisión legal, dominio HTTPS y prueba de instalación PWA en teléfono real.
- No se añadieron tasas nuevas al repositorio: las tasas son datos de operación y se administran desde el panel.

## Bitácora — 2026-12-07

- Registro de clientes probado en producción con `Confirm email` OFF: alta, login, logout y perfil funcionan; los usuarios de prueba se eliminaron.
- `/cuenta` muestra un acceso directo a **Panel de administración** cuando el perfil tiene `is_admin`; `/admin/pedidos` responde 200 con la cuenta real.
- El enlace de recuperación de contraseña se sustituyó por **Escríbenos por WhatsApp** mientras no haya SMTP/Resend.
- Desplegado en producción el commit `49835a4` con deployment `dpl_B92ggrXfGneCVy4CGZmhKjWdTrCF` (`mesirve-granma-axr17sp4u-jummper.vercel.app`), aliaseado a `https://mesirve-granma.vercel.app`.
- Verificado en producción: `/cuenta` público con WhatsApp y sin enlace de recuperación, `/cuenta` de admin con acceso al panel, `/admin/pedidos` 200 y `/api/health` 200 con base de datos arriba.
- Fase 8A implementada: `combo_items`, campos `discount_bps`/`allow_extras`/`max_extras`, CRUD admin de combos, contenido, espacios/opciones, extras y combos personalizados.
- Migración `0006_minor_ultron.sql` aplicada a Supabase; `combo_items` suma una tabla y las políticas pasan a 37 (32 tablas protegidas).
- Reglas globales de combos personalizados en `settings`: 10 % de descuento, mínimo 3 y máximo 20 productos; editables desde `/admin/combos`.
- Verificado en desarrollo el admin real: crear combo, añadir producto, guardar reglas y borrado seguro. Verificado en tienda: combos de la casa, ahorro, extras y creador de combo personalizado.
- Añadidos tests de precios de combos (26 tests en total). `npm run typecheck`, `npm run lint`, `npm test` y `npm run build` pasan.
- Endurecido el borrado de productos: si están dentro de un combo o en opciones de constructor, se archivan y se avisa; nunca se dejan combos incompletos.
- El borrado de combos limpia las líneas del carrito también cuando el combo se archiva por tener pedidos.
- Compra E2E de prueba: combo personalizado (26,90 → 24,21) + Combo Familiar con extra de Ajiaco (35,00) = 59,21 USD; `order_items.combo_selection` guarda `custom` con descuento y `included`/`extras`. El pedido de prueba se eliminó después de verificar.
- Pendiente de 8A: contenido real de combos y fotos; después siguen 8B–8E.

## Bitácora — 2026-12-08

- Fase 8B implementada: tablas `offers`, `offer_products`, `coupons` y `coupon_redemptions`; migraciones `0007_uneven_micromacro.sql` y `0008_swift_mysterio.sql` aplicadas a Supabase (36 tablas, 39 políticas).
- Ofertas con ventana de fechas en hora de La Habana, precio promocional por producto, multiplicador de puntos y resolución de solapamientos por mejor precio y luego mayor multiplicador.
- Cupones porcentuales o fijos con subtotal mínimo, tope de descuento, usos totales y usos por perfil; normalización a mayúsculas, bloqueo y canje dentro de la transacción del pedido.
- Al cancelar o rechazar un pedido se libera el cupón y se descuenta el uso; así un pedido impago no consume la campaña.
- `order_items.points_multiplier` guarda el multiplicador por línea, no solo el máximo del pedido, para que la Fase 8C pueda acreditar puntos con precisión.
- `/ofertas` y el bloque de ofertas de la home usan la misma oferta ganadora cuando hay solapamientos; la home ya no muestra descuentos manuales que no estén en una oferta activa.
- La vista previa del cupón se invalida si cambia el subtotal y al confirmar solo se envía un código ya validado; el servidor vuelve a comprobarlo.
- Admin de ofertas y cupones verificado en desarrollo: crear oferta, asignar productos y crear cupón `PRUEBA10` (10 %, 5 usos, 1 por perfil).
- Tienda verificada: `/ofertas` mostró Ajiaco a 8,40 USD frente a 10,50 USD, −20 % y 2× puntos.
- Compra E2E verificada: Ajiaco con oferta 8,40 USD + cupón `PRUEBA10` (−0,84) = 7,56 USD. El pedido guardó `coupon_code`, descuento, `points_multiplier = 2` y `order_items.offer_id`; el detalle mostró el descuento y el cupón.
- Segunda prueba E2E con `PRUEBA8B`: el pedido guardó `order_items.points_multiplier = 2`; al rechazar el pago desde el admin, `coupon_redemptions` se eliminó y `used_count` volvió a 0. Los pedidos, ofertas y cupones de prueba se eliminaron después.
- `npm run typecheck`, `npm run lint`, `npm test` (32 tests) y `npm run build` pasan.
- Pendiente de 8B: cupones automáticos de compra anticipada y confirmación de reglas de emisión.
- Pendiente conocido: si una oferta termina entre el carrito y la confirmación, el pedido se crea con el precio vigente y el comprador lo ve antes de pagar; falta un aviso explícito de cambio de precio.
- Fase 8C implementada: `profiles.is_manager`; tablas `manager_invites`, `notifications`, `campaigns` y `points_redemptions`; migración `0009_careful_archangel.sql` aplicada a Supabase (40 tablas, 43 políticas).
- Puntos al entregar con multiplicador por línea, referidos recurrentes del 10 %, canje en checkout, devolución idempotente al rechazar/cancelar y notificaciones in-app.
- Verificado E2E: alta con `?ref=`, pedido entregado con +10 puntos y +1 al referidor, canje de 510 puntos por 5,10 USD, rechazo con devolución de 510 y notificaciones leídas.
- Verificado E2E de gestor: promoción, bloqueo de `/finalizar`, solicitud de canje rechazada con devolución y campaña aprobada por el admin.
- Datos de prueba eliminados: 0 pedidos, 0 movimientos de puntos, 0 referidos, 0 campañas, 0 invitaciones y solo el admin real; el siguiente pedido vuelve a `MS-2026-000001`.
- `npm run typecheck`, `npm run lint`, `npm test` (37 tests) y `npm run build` pasan.
- Pendiente de 8C: antifraude de referidos, ajustes manuales auditados, uso público de campañas y notificaciones reales por email/WhatsApp.
- Repositorio publicado en GitHub: `https://github.com/jummper2015/mesirve`, rama `main` con todos los commits de 8A, 8B y 8C.
- Desplegado en producción el commit `d03bfef` con deployment `dpl_DPhZdqvtwyp9s3Td4TRmaHYjM9Ze` (`mesirve-granma-mf2tofmce-jummper.vercel.app`), aliaseado a `https://mesirve-granma.vercel.app`.
- Verificado en producción: `/api/health` 200 con base de datos arriba y commit `d03bfef`; home, `/ofertas`, `/cuenta/puntos`, `/admin/login` y `sitemap.xml` responden 200; las rutas admin protegidas (`/admin/ofertas`, `/admin/cupones`, `/admin/gestores`, `/admin/campanas`, `/admin/puntos`) redirigen 307 al login.

## Bitácora — 2026-12-11

- Diagnóstico del 500/congelamiento de producción: `postgres.js` enviaba varias consultas en pipeline por el mismo socket contra el pooler de Supabase. Supavisor dejaba la conexión en `ClientRead` esperando un `Bind` que el cliente no enviaba; la conexión envenenada bloqueaba las siguientes peticiones, sobre todo `/admin/operacion`.
- Sustituido `postgres.js` por `pg` (`drizzle-orm/node-postgres`) en `src/db/index.ts`: `pg` encola una consulta por conexión y no hace pipeline. Se mantiene el pooler de transacciones en el puerto `6543`, `max: 3` para URLs del pooler, `statement_timeout` 15 s, `query_timeout` 20 s y `maxLifetimeSeconds` 60.
- Añadido `pg` y `@types/pg`; `postgres` se conserva para scripts de migración. `.vercelignore` excluye `.tmp-*`.
- Prueba local de 20 ciclos con las 5 consultas paralelas de `/admin/operacion`: todas correctas; transacción con `insert`/`update`/`returning` y `rollback` verificada sobre `currencies` (sin dejar datos).
- Desplegado el commit `cdf0a67` con deployment `dpl_38jLKrEA67GbRR1dZfuW54epAxAx` en `https://mesirve-granma.vercel.app`.
- Verificación en producción: `/api/health` 200 y base arriba; 10/10 peticiones seguidas a `/admin/operacion` responden 200 (0,49–13,36 s, la primera en frío); los 11 paneles admin (`/admin`, campañas, catálogo, categorías, combos, cupones, gestores, ofertas, operación, pedidos y puntos) responden 200.
- Rendimiento observado: home 0,49 s, catálogo página 1 1,86 s con 24 productos, página 2 0,35 s, `/admin/operacion` 0,50–2,91 s en caliente. La home y el catálogo ya no cargan todo el inventario.
- `npm run typecheck`, `npm run lint`, `npm test` (37 tests) y `npm run build` pasan. `npm audit --omit=dev` sin vulnerabilidades.
