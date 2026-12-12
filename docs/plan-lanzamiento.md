# Plan de cierre de lanzamiento — MESIRVE

Actualizado: 2026-12-11 · Base desplegada: `a526b70` · Producción: `https://mesirve-granma.vercel.app`

Este documento ordena lo que falta para lanzar. Los puntos **1 y 2** los lleva el cliente
(validación E2E de fidelidad y datos operativos). Del **3 al 8** los ejecuto yo, en el orden
propuesto, con verificación en producción y sin tocar datos reales.

---

## 0. Reparto y dependencias

| # | Frente | Quién | Depende de | Estado |
|---|---|---|---|---|
| 1 | E2E de fidelidad en producción (bono, puntos, referidos, CUP) | Cliente | Cuentas `TEST` y datos de pago de prueba | Pendiente |
| 2 | Datos operativos reales (cobro, franjas, tasas, zonas, WhatsApp) | Cliente | Información del negocio | Pendiente |
| 3 | Rotación de token de Vercel + logs estructurados/alertas | Yo | Acceso a la cuenta de Vercel (token) | Pendiente |
| 4 | Rendimiento de `/admin/catalogo` y `/admin/categorias` | Yo | Nada | Pendiente |
| 5 | QA móvil/PWA, accesibilidad y pulido responsive | Yo | Un teléfono real para instalar la PWA | Pendiente |
| 6 | Legal y textos públicos de fidelidad | Yo redacto / abogado valida | Revisión legal externa | Pendiente |
| 7 | Verificación de email y avisos transaccionales | Yo | Dominio + SMTP/Resend | Bloqueado |
| 8 | Reconciliación de documentación con el modelo nuevo | Yo | Nada | Pendiente |

Regla de trabajo: nada de esto se mezcla con los datos reales. Los pedidos, cuentas y
movimientos de prueba llevan prefijo `TEST` y se borran al terminar (ver §1.3).

---

## 1. Tus puntos 1 y 2 (checklist para que los ejecutes)

### 1.1 Matriz E2E de fidelidad

Un pedido por escenario, todos con cuenta cliente `TEST` y gestor `TEST`. El subtotal es
**productos y combos después de ofertas y cupón**, sin envío.

**Puntos del cliente (se acreditan al pasar a `delivered`)**

| Pedido | Base (USD) | Puntos esperados |
|---|---|---|
| A | 99.99 | 1 |
| B | 100.00 | 2 |
| C | 100.00 con cupón de 40 → base 60.00 | 1 |
| D | 40.00 + oferta que suma 3 pts + cupón que suma 4 pts | 1 + 7 = 8 |
| E | igual que D pero el tope del admin es 5 | 1 + 5 = 6 |

**Bono de bienvenida (5 USD)**

- [ ] Con 49.99 USD en productos no aparece; con 50.00 sí.
- [ ] Exige aprobación previa del admin.
- [ ] No se puede combinar con cupón; sí con ofertas.
- [ ] Se marca `used` al crear el pedido y se libera al cancelar o rechazar.
- [ ] Caduca a los 30 días.
- [ ] No cubre envío.

**Canje**

- [ ] Con 4 puntos no se puede canjear; con 5 sí (5.00 USD).
- [ ] El canje no baja el nivel de puntos del pedido.
- [ ] El saldo baja exactamente lo canjeado y el pedido guarda puntos y centavos.

**Referidos**

- [ ] Referidor normal: +1 punto cuando el pedido del referido se entrega, sin importar el monto.
- [ ] Pedido cancelado o no entregado: 0 puntos al referidor.
- [ ] Referidor gestor: recibe CUP, no puntos de cliente.

**Comisiones de gestor (se acreditan al pasar a `paid`)**

| Base (USD) | CUP esperados |
|---|---|
| 39.99 | 0 |
| 40.00 | 2 500 |
| 99.99 | 2 500 |
| 100.00 | 5 000 |
| 100.00 con cupón de 40 → base 60.00 | 2 500 |

- [ ] Pagado y luego cancelado: la comisión se revierte y el cliente no recibe puntos.
- [ ] El saldo CUP del gestor es independiente del saldo de puntos.
- [ ] Solicitud de retiro sin mínimo; el admin aprueba y el saldo queda correcto.

### 1.2 Datos operativos para cerrar

- [ ] Cuentas de cobro reales por método (titular, banco, número, instrucciones ES/EN).
- [ ] Franjas de entrega futuras con capacidad y `cutoff_at`.
- [ ] Tasas FX vigentes (EUR y resto de monedas activas; GBP sigue fuera).
- [ ] Zonas de Granma con tarifa definitiva y orden.
- [ ] WhatsApp real confirmado (`5358583306`) y horario de atención.
- [ ] Decidir política de caducidad de puntos (hoy no caducan) antes de publicar reglas.

### 1.3 Limpieza al terminar

En una sola transacción, borrar por identificadores `TEST`: `order_events`, `payments`,
`order_items`, `coupon_redemptions`, `points_ledger`, `manager_ledger`, `manager_payouts`,
`points_redemptions`, `welcome_bonus_claims`, `referrals`, `notifications`, `orders`,
y luego los perfiles `TEST`. Verificar que los contadores vuelven al estado inicial y que el
admin real sigue intacto. No borrar por rango de fechas.

---

## 2. Punto 3 — Observabilidad y token de Vercel

**Problema:** el token actual devuelve `403 permission_denied`, así que no hay acceso a logs
de runtime. Sin logs no se puede diagnosticar producción.

**Trabajo**

1. **Rotar el token (requiere tu cuenta de Vercel):** revocar el token expuesto, crear uno
   nuevo con alcance mínimo (solo el proyecto), guardarlo en `.env.local` y en el gestor de
   secretos. Revisar que ningún `.env*` esté versionado y que el token viejo no esté en el
   historial de git.
2. **`src/instrumentation.ts`** con `onRequestError` (API de Next 16): registrar cada error de
   servidor como una línea JSON con `level`, `scope`, `routePath`, `routeType`, `digest`,
   `method` y `path`, sin cuerpo ni cabeceras.
3. **`src/lib/log.ts`:** helpers `logInfo`, `logWarn`, `logError` con campos permitidos y
   redacción de email/teléfono (máscara, nunca valor completo). Sustituir los `console.error`
   sueltos de server actions y `/api/health`.
4. **Alertas:** uptime monitor externo contra `/api/health` cada 5 min (200/503) y aviso de
   deploy fallido. Sentry queda opcional tras `SENTRY_DSN`; no lo instalo sin DSN.
5. **Smoke de logs:** forzar un error controlado en preview, comprobar que aparece una sola
   línea con `digest`, y que `/api/health` sigue devolviendo commit y latencia.

**Hecho cuando:** los errores de producción se leen en Vercel como JSON filtrable, no hay PII
en los logs y el token viejo está revocado.

---

## 3. Punto 4 — Rendimiento de catálogo y categorías del admin

**Diagnóstico actual (código, no suposiciones)**

- `requireAdmin()` se ejecuta **dos veces por navegación**: en `admin/(panel)/layout.tsx` y en
  cada página. Son 2 llamadas a `supabase.auth.getUser()` (red) + 2 consultas a `profiles`.
- `/admin/catalogo` pinta **todas** las filas dos veces (tabla desktop + tarjetas móvil). Con
  200 productos eso explica el HTML de ~2.3 MB.
- `/admin/categorias` hace una sola consulta pequeña; sus 16.35 s medidos coinciden con la
  época del cuelgue del pooler, ya corregido con `pg`. Hay que **volver a medir** antes de
  optimizar a ciegas.

**Trabajo**

1. **Medir primero:** script `scripts/bench-admin.mjs` con sesión de admin (storageState) que
   registre TTFB y peso HTML en frío y en caliente, 10 pasadas. Guardar línea base.
2. **Deduplicar sesión:** envolver `getAdminUser`/`getCustomerUser` en `cache()` de React para
   que layout y página compartan una sola validación por request. Mantener `requireAdmin()` en
   ambos como defensa en profundidad.
3. **Paginar el catálogo:** `?page=` con 24 por página (igual que la tienda), contador total y
   navegación que conserve `q`, `categoria` y `estado`. Añadir `limit/offset` y un `count` con
   los mismos filtros en `src/lib/admin-catalog.ts`.
4. **Una sola consulta de contadores:** reemplazar las 4 consultas de `getAdminCatalogCounts`
   por agregados `count(*) filter (where ...)`.
5. **Reducir DOM:** paginar ya baja el peso ~90 %. Si tras medir sigue pesado, renderizar una
   sola estructura responsive en vez de duplicar filas.
6. **Solo si hace falta:** índices para búsqueda (`pg_trgm` sobre `name_es/name_en/slug`). Con
   200 filas no es el cuello de botella; documentar el umbral (p. ej. >2 000 productos).
7. **Carga concurrente:** 20 peticiones simultáneas a catálogo, categorías y operación sin
   timeouts ni 500.

**Criterios de aceptación**

| Métrica | Objetivo |
|---|---|
| `/admin/categorias` en caliente | < 600 ms |
| `/admin/catalogo` en caliente (24 filas) | < 800 ms |
| HTML del catálogo | < 400 KB |
| Primera carga en frío | < 3 s |
| 20 peticiones concurrentes | 0 errores, 0 timeouts |
| `typecheck`, `lint`, `test`, `build` | En verde |

Verificar también que filtros, «Agotar/Reponer», borrado seguro y paginación conservan el
comportamiento actual.

---

## 4. Punto 5 — QA móvil, PWA y accesibilidad

**Matriz**

- 360×800 (Android), 375×667 (iPhone SE), 390×844 (iPhone 14), 768×1024 (tablet).
- Android Chrome + instalación PWA; iOS Safari + «Añadir a pantalla de inicio».
- ES y EN en cada flujo.

**Flujos a probar**

- [ ] Home, catálogo con filtros, ficha de producto, combos y ofertas.
- [ ] Carrito, checkout completo (mapa, zona, franja, comprobante desde cámara), seguimiento.
- [ ] Registro, login, recuperación, cuenta, pedidos, favoritos, puntos.
- [ ] Admin en móvil: pedidos, catálogo, operación.
- [ ] Offline: home y catálogo cacheados, pantalla offline, admin/checkout nunca cacheados.
- [ ] Safe-area en bottom nav y barras fijas; teclado no tapa el CTA; sin scroll horizontal.
- [ ] Pull-to-refresh, botón atrás y deep links (`?ref=`, `?categoria=`).

**Accesibilidad**

- [ ] axe sin violaciones críticas en home, catálogo, producto, checkout y cuenta.
- [ ] Foco visible, etiquetas en formularios, contraste AA, objetivos táctiles ≥ 44 px.
- [ ] `prefers-reduced-motion` respetado en las animaciones de `motion`.

**Rendimiento**

- [ ] Lighthouse móvil: LCP < 2.5 s en 4G, CLS < 0.1, INP < 200 ms.
- [ ] Peso de imágenes y fuentes; sin layout shift por `DishArt`/fotos.

**Entregable:** `docs/qa-movil.md` con dispositivos, hallazgos, capturas y estado. Si cambia la
estrategia de caché, subir `VERSION` en `public/sw.js`.

---

## 5. Punto 6 — Legal y reglas públicas de fidelidad

1. **Revisión legal** de `/terminos` y `/privacidad` (hoy son borradores): responsable del
   tratamiento, encargados (Supabase, Vercel, almacenamiento de imágenes), conservación,
   derechos, transferencias internacionales, cookies/localStorage y edad mínima.
2. **Publicar las reglas de fidelidad** en una página propia (o sección de `/como-funciona`):
   cómo se ganan (1 o 2 puntos), valor (1 punto = 1 USD), mínimo de canje (5), qué no baja el
   nivel, bono de bienvenida (5 USD, mínimo 50, 30 días, sin cupón), referidos (1 punto por
   pedido entregado), cancelaciones y caducidad (a definir).
3. **Términos de gestores** (CUP, 2 500/5 000, sin mínimo de retiro, aprobación del admin),
   separados de las reglas del cliente.
4. **Consentimiento del registro** enlazando términos y privacidad en ES/EN.

**Hecho cuando:** el abogado valida los textos, las reglas publicadas coinciden exactamente con
`src/lib/loyalty.ts` y el registro enlaza ambas páginas.

---

## 6. Punto 7 — Email y verificación (bloqueado)

No se puede avanzar sin dominio + SMTP/Resend. Cuando exista:

1. Configurar SMTP en Supabase y plantillas con `{{ .Token }}` (alta) y
   `{{ .ConfirmationURL }}` (recuperación).
2. Activar «Confirm email» y probar el código de 6 dígitos en producción.
3. Exigir email confirmado para solicitar el bono de bienvenida; añadir reenvío con límite.
4. Avisos transaccionales: pedido creado, pago aprobado/rechazado, en ruta, entregado.
5. Alternativa provisional: mantener la aprobación manual del bono y los avisos in-app.

---

## 7. Punto 8 — Reconciliar documentación

`PROGRESO.md` sigue describiendo el modelo anterior (100 puntos = 1 USD, mínimo 100, 10 % de
referido) y no recoge la migración `0010`. Hay que actualizar:

- Fase 4 y Fase 8C con el modelo vigente: 1/2 puntos, 1 punto = 1 USD, mínimo 5, referido 1
  punto, bono 5/50/30, tope de puntos extra 10, comisiones 2 500/5 000 CUP.
- Tabla de decisiones (2026-12-10/11) y lista de migraciones (`0010_steep_sabra.sql`).
- Notas técnicas: `pg` en 5432/6543, `cache()` de sesión admin, paginación 24, `instrumentation`.
- `docs/despliegue.md`: smoke test con fidelidad y medición de admin.
- Bitácora del cierre.

**Hecho cuando:** un lector nuevo puede entender las reglas reales sin abrir el código y no
quedan cifras contradictorias.

---

## 8. Orden recomendado

| Semana | Trabajo | Por qué |
|---|---|---|
| 1 | Punto 4 (rendimiento) + Punto 3 (token y logs) | Desbloquea diagnosticar y operar; no depende de nadie |
| 2 | Punto 5 (QA móvil/PWA) y correcciones | Es lo que más afecta a la conversión real |
| 3 | Punto 6 (legal) + Punto 8 (docs) | Cierra el lanzamiento; legal es externo y tarda |
| Después | Punto 7 (email) | Solo cuando exista dominio/SMTP |

Tus puntos 1 y 2 corren en paralelo: sin datos de cobro y franjas reales el checkout no se
puede abrir al público, aunque todo lo demás esté listo.

---

## 9. Definición de «listo para lanzar»

- [ ] E2E de fidelidad cerrado y datos de prueba borrados.
- [ ] Datos de cobro, franjas, tasas, zonas y WhatsApp reales cargados.
- [ ] Token de Vercel rotado; errores visibles como logs estructurados; alerta de health.
- [ ] Admin: catálogo y categorías dentro de los objetivos de §3.
- [ ] QA móvil/PWA y accesibilidad sin bloqueantes; evidencia en `docs/qa-movil.md`.
- [ ] Términos, privacidad y reglas de fidelidad revisados y publicados.
- [ ] `typecheck`, `lint`, `test` y `build` en verde; `/api/health` con el commit nuevo.
- [ ] Rollback probado según `docs/despliegue.md`.

## 10. Riesgos abiertos

| Riesgo | Mitigación |
|---|---|
| Rotar el token requiere tu cuenta de Vercel | Lo haces tú o me pasas un token nuevo con alcance mínimo |
| No hay entorno de staging | E2E en producción con cuentas `TEST` y limpieza transaccional |
| `/admin/categorias` vuelve a ir lento | Medir antes/después y vigilar con logs de latencia |
| Legal depende de tercero | Redactar ya y reservar la validación en la semana 3 |
| Faltan fotos reales (0/200) | No bloquea código; sí bloquea la percepción de producto terminado |
| Puntos sin caducidad definida | Decidirlo antes de publicar las reglas |
