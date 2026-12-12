# Revisión y diseño — Empaques, usuarios, gestores y dashboard

Fecha: 2026-12-11 · Base: `a526b70` · Alcance: posterior al lanzamiento (no bloquea el plan de `docs/plan-lanzamiento.md`)

Este documento revisa lo que ya existe, señala los huecos reales y propone el diseño
funcional y técnico. No se ha modificado código ni base de datos.

---

## 1. Resumen ejecutivo

| Petición | Estado actual | Qué falta | Tamaño |
|---|---|---|---|
| Empaques Saco y Tubo | Enum `unit/box/basket`; el admin solo ofrece Caja y Cesto | 2 valores de enum, migración, selector, validación y tipos | S (0,5 día) |
| Gestión de usuarios | Hay `profiles`, pedidos, puntos y referidos; no hay pantalla | Listado, ficha, métricas y árbol de referidos | M (2–3 días) |
| Productos que gustan / no gustan | Favoritos y reseñas con nota; no hay señal de rechazo | Definir señal de “no me gusta” y construir el informe | S–M (1–2 días) |
| Árbol y rendimiento de gestores | Comisión directa y panel básico de invitaciones | Ficha de gestor, árbol, conversión y evolución | M (2 días) |
| Cupones para gestores | Cupones globales sin dueño | Modelo de adquisición, columnas, libro CUP y reglas | L (3–5 días) |
| Dashboard general | `/admin` redirige a Pedidos; Operación solo muestra configuración | KPIs, gráficos, alertas y tablas | L (4–6 días) |

**Conclusión:** todo es viable con la base actual. Lo que exige decisión de negocio, no de
código, es (a) si los referidos premian varios niveles o solo se visualizan, (b) cómo adquiere
un gestor un cupón y qué gana exactamente, y (c) si se añade un botón explícito de “no me
interesa”. Sin esas tres respuestas, implementar sería adivinar.

---

## 2. Empaques: Saco y Tubo

### Lo que hay

- `packaging_kind` = `unit | box | basket` (`src/db/schema.ts:73`).
- La unidad usa el precio base del producto; caja y cesto son presentaciones con precio total
  propio, `units_per_pack`, activo y orden (`product_packaging`).
- El admin solo permite `box` y `basket` (`src/components/admin/packaging-editor.tsx`).
- La ficha pública no muestra el tipo: muestra el nombre libre de la presentación. Por eso
  añadir tipos no cambia el diseño de la tienda.

### Cambios necesarios

1. **Enum:** añadir `sack` y `tube` a `packaging_kind`.
2. **Migración:** `ALTER TYPE packaging_kind ADD VALUE 'sack';` y `'tube'`. En PostgreSQL 17
   se puede ejecutar dentro de la migración, pero el valor nuevo no debe usarse en la misma
   transacción; la migración solo altera el tipo, así que es segura. Orden de despliegue:
   migración primero, app después.
3. **Admin:** `<option value="sack">Saco</option>` y `<option value="tube">Tubo</option>`.
4. **Validación:** aceptar los cuatro tipos en `readPackaging` y en el tipo `PackagingValues`.
5. **Tipos:** ampliar `AdminPackaging.kind` y `ProductDetail.packaging.kind`.
6. **Textos:** el bloque “Cajas y cestos” pasa a “Presentaciones” con ayuda que mencione
   caja, cesto, saco y tubo. El mensaje de error `packaging_kind` se mantiene.
7. **Datos:** no hay migración de datos; los registros actuales siguen siendo `box/basket`.

**Criterio de aceptación:** se puede crear un saco y un tubo desde la ficha de producto, la
tienda los muestra con su nombre y precio, el pedido guarda `packaging_id` y el snapshot, y
`typecheck/lint/test/build` pasan.

---

## 3. Gestión de usuarios

### Lo que hay

- `profiles` es la fuente de verdad: email, nombre, teléfono, país, moneda, idioma, `is_admin`,
  `is_manager`, alta.
- Compras en `orders` (`profile_id`, total, estado, fechas).
- Puntos en `points_ledger` (saldo = suma de `delta`).
- Referidos en `referrals` (`referrer_id`, `referee_id`, estado); cada persona tiene como
  máximo un referidor, así que la estructura ya es un árbol.
- Favoritos y reseñas por perfil.
- No existe ninguna pantalla de usuarios en el admin.

### Diseño propuesto

**`/admin/usuarios`** — listado paginado (25 por página) con búsqueda por email/nombre/teléfono
y filtros: todos, clientes, gestores, admins, con referidos, sin compras, inactivos.

Columnas: usuario, rol, alta, pedidos, compras pagadas, gasto total, puntos actuales, referidos
directos, último pedido. Orden por alta, gasto o actividad.

**`/admin/usuarios/[id]`** — ficha con:

- Datos de contacto y rol (sin editar email ni contraseña desde aquí).
- Resumen: pedidos totales/entregados/cancelados, gasto, ticket medio, puntos ganados y
  canjeados, saldo, primer y último pedido.
- Árbol de referidos: quién lo trajo, sus referidos directos y el árbol completo por niveles,
  con estado de cada nodo (registrado, con compra, comprador activo) y enlaces a cada ficha.
- Favoritos y reseñas recientes.
- Movimientos de puntos y de CUP si es gestor.
- Acciones sensibles (ajuste manual de puntos, cambio de rol) con registro en `audit_log`.

**Árbol de referidos:** consulta recursiva (`WITH RECURSIVE`) desde el perfil, con límite de
profundidad (p. ej. 6) y protección contra ciclos. Para cada nivel: total, cuántos compraron al
menos una vez y cuántos siguen comprando en los últimos 90 días.

**Definiciones que hay que fijar**

- “Compra” = pedido `paid` o `delivered`; los cancelados no cuentan para gasto.
- “Puntos acumulados” = saldo actual; “histórico” = suma de deltas positivos.
- “Usuario registrado” = fila en `profiles`. Supabase Auth puede tener usuarios sin perfil
  (registros a medias); conviene un chequeo de huérfanos, no sumarlos a la métrica.

### Privacidad y seguridad

- Solo admin; el listado muestra email y teléfono porque son datos operativos.
- Sin exportación masiva en la primera versión; si se añade, con confirmación y auditoría.
- Los ajustes manuales de puntos y CUP deben quedar en `audit_log` con actor, motivo y delta.
- Los datos personales y el árbol de referidos son información sensible: aplicar retención y
  borrado por cuenta según la política de privacidad.

### Rendimiento

- Evitar N+1: una consulta agregada para el listado y otra por ficha.
- Índices que faltan: `favorites(product_id)` y `order_items(product_id)` para los informes de
  productos; `profiles(created_at)` para altas por periodo. `referrals(referrer_id)` ya existe.
- Paginación obligatoria desde el primer día.

---

## 4. Productos que gustan y que no gustan

### Lo que se puede medir hoy

| Señal | Fuente | Interpretación |
|---|---|---|
| Me gusta explícito | `favorites` | Intención, no compra |
| Nota | `reviews.rating` 1–5 | Satisfacción real, solo de compradores entregados |
| Compra | `order_items` | Preferencia revelada |
| Cancelación | `orders` + `order_items` | Fricción, no necesariamente rechazo al producto |

### El hueco

No existe “no me gusta”, ni visitas, ni “visto y no comprado”. Sin una señal nueva, lo más
honesto es **no inventar un ranking de disgustos**. Opciones:

1. **Solo reseñas bajas + cancelaciones** (sin cambios de esquema): rápido, pero sesgado y con
   pocos datos al principio.
2. **Botón “No me interesa”** en la ficha, junto al corazón: tabla
   `product_reactions(profile_id, product_id, reaction 'like'|'dislike')` o tabla separada.
   Da señal directa, pero exige UI y moderación.
3. **Analítica de visitas** (producto visto, añadido al carrito, abandonado): la señal más
   útil para “no le gusta”, pero requiere instrumentación y consentimiento de cookies.

**Recomendación:** opción 1 ahora + opción 2 si quieres una señal explícita. La opción 3 es
un proyecto aparte y no debe mezclarse con el lanzamiento.

### Informe propuesto

En `/admin/productos/preferencias` (o dentro del dashboard):

- **Más queridos:** favoritos + nota media + nº de reseñas.
- **Más comprados:** unidades e ingresos por producto, con categoría.
- **Peor valorados:** nota media ≤ 2,5 con mínimo de 3 reseñas (evitar conclusiones con 1 voto).
- **Con más cancelaciones:** tasa de cancelación por producto, con el total como contexto.
- **Sin tracción:** productos con favoritos pero cero compras, o con muchas visitas si se
  instrumentan.
- **Cruces:** producto que gusta pero no se compra (precio, foto, disponibilidad) vs producto
  que se compra pero se valora mal (calidad, expectativa).

Cada fila enlaza al producto y permite filtrar por categoría y periodo. Los gráficos deben
acompañarse de una tabla accesible; nunca decidir solo por un gráfico.

---

## 5. Gestores: árbol, actividad y cupones

### Lo que hay

- `/admin/gestores` solo invita, promueve, desactiva y muestra enlaces.
- Comisión en CUP al aprobar el pago de un referido **directo**: 2 500 CUP (40–99,99 USD) o
  5 000 CUP (≥100 USD).
- El árbol existe en `referrals`, pero no se visualiza.
- El gestor ve su saldo CUP y solicita retiros en `/cuenta/puntos`.
- Los cupones son globales: código, descuento, usos, vigencia; no tienen dueño.

### Ficha de gestor

**`/admin/gestores/[id]`** con:

- Referidos directos, árbol total por niveles, altas por mes.
- Cuántos están registrados, cuántos compraron al menos una vez y cuántos compraron en los
  últimos 90 días (conversión y retención).
- GMV atribuido (pedidos pagados de su árbol), comisiones ganadas, pagadas y saldo CUP.
- Historial de comisiones y retiros.
- Tabla de referidos: alta, primer pedido, pedidos, gasto, último pedido, estado.
- Ranking de gestores por conversión y GMV, no solo por número de invitados.

**En el panel del gestor:** el mismo resumen limitado a su subárbol, para que vea su evolución
sin acceder a datos de otros gestores.

### Cupones: tres modelos posibles

| Modelo | Cómo funciona | Ventaja | Riesgo |
|---|---|---|---|
| A. Solicitud + aprobación | El gestor pide un cupón; el admin lo crea y se lo asigna | Control total, sin cambios de saldo | Trabajo manual, poca autonomía |
| B. Compra con CUP | El gestor paga CUP de su saldo y recibe un código con valor y vigencia definidos por el admin | Autonomía, usa el saldo que ya gana, incentiva vender | Abuso si el código se filtra; hay que topar y auditar |
| C. Asignación por rendimiento | El admin entrega cupones al alcanzar metas de referidos/ventas | Premia el trabajo real | Más complejo de operar y comunicar |

**Recomendación:** empezar por **A** (una semana, sin tocar saldos) y evolucionar a **B** con
guardarraíles: catálogo de cupones definido por el admin, coste en CUP, compra no reembolsable,
máximo mensual por gestor, un solo cupón por pedido (ya se cumple), caducidad corta y registro
en `audit_log`. El “beneficio extra” del gestor debe definirse: ¿más comisión si el cupón se
usa, o solo más ventas? Si es comisión extra, hay que añadir un motivo al libro CUP.

### Cambios de esquema para B

- `coupons.manager_id` (nullable; nulo = cupón global del admin).
- `coupons.cost_cup` (lo que pagó el gestor) y `coupons.issued_at`.
- `manager_ledger_reason`: `coupon_purchase` y, si aplica, `coupon_refund`.
- Opcional `coupon_issuances` para separar la emisión del cupón de su uso y auditar quién lo
  compró, cuándo y por cuánto.
- El checkout no cambia: el cupón se valida igual; solo se añade el filtro de dueño si se
  decide que solo lo usen clientes de ese gestor.

### Antifraude

- Un gestor no puede comprar ni usar sus propios cupones (ya no puede comprar).
- Tope de cupones por mes y por gestor; coste debitado al instante.
- Código de un solo uso o usos limitados; si se filtra, la pérdida es del gestor y está topada.
- No se devuelve el CUP si el cupón caduca sin usarse (o se devuelve solo si lo cancela el admin;
  decidirlo).
- Revisar patrones: muchos cupones comprados y pocos usados, o un mismo cliente usando cupones
  de varios gestores.

---

## 6. Dashboard general del administrador

### Ruta y navegación

`/admin` deja de redirigir a Pedidos y pasa a ser el **Resumen**. Se añade “Resumen” al inicio
del menú y “Usuarios” junto a Gestores. El dashboard es solo del admin.

### Contenido propuesto

**1. Alertas y trabajo pendiente** (lo primero que ve el admin)

- Pagos en revisión, bonos de bienvenida pendientes, canjes de puntos, retiros de gestores,
  campañas pendientes, productos agotados, monedas sin tasa y franjas sin cupo.
- Cada alerta enlaza a la pantalla donde se resuelve.

**2. KPIs del periodo** (7/30/90 días, mes actual, personalizado)

- Ingresos por pedidos pagados/entregados (USD), pedidos, ticket medio.
- Clientes nuevos, compradores únicos, compradores recurrentes, tasa de recompra.
- Embudo: registros → primer pedido → segundo pedido.
- Puntos emitidos, canjeados y saldo pendiente; comisiones CUP ganadas y pagadas.
- Cancelaciones y tasa de cancelación.

**3. Gráficos**

| Gráfico | Tipo | Fuente |
|---|---|---|
| Ventas por día/semana | línea o barras | `orders` pagados |
| Pedidos por estado | barras apiladas | `orders.status` |
| Altas de usuarios y referidos | línea | `profiles`, `referrals` |
| Top categorías/productos | barras horizontales | `order_items` |
| Embudo de conversión | barras | perfiles + pedidos |
| Ranking de gestores | barras | `referrals` + `orders` |

**4. Tablas**

- Últimos pedidos y pedidos que requieren acción.
- Top productos (unidades, ingresos, nota media).
- Top gestores (referidos, compradores activos, GMV, CUP).
- Clientes en riesgo: sin compra en 60/90 días, con saldo de puntos sin usar.

### Implementación

- Server Components con consultas agregadas en SQL; nada de cargar pedidos en memoria.
- **Gráficos SVG propios** (sin dependencia): ligeros, sin JavaScript de cliente, accesibles y
  suficientes para 6 gráficos. Si se quiere tooltip interactivo, valorar `recharts` con import
  dinámico; añade ~100 KB y no es necesario para la primera versión.
- Filtro de periodo por `searchParams`; zona horaria `America/Havana`; sin caché (datos vivos).
- Presupuesto: cada bloque una consulta; el dashboard completo no debe pasar de ~8 consultas y
  300 ms en caliente.
- Índices: `orders(created_at)` y `orders(status)` ya existen; añadir los de productos y
  `profiles(created_at)`.
- Estado vacío honesto: con pocos pedidos, mostrar “aún no hay datos suficientes” en vez de
  gráficos planos que parezcan errores.

### Definiciones para no discutir cifras

- Ingresos = `total_usd_cents` de pedidos `paid`/`delivered`, sin contar cancelados.
- El envío se muestra aparte; el margen no se calcula hasta la Fase 8D.
- Un cliente es “recurrente” con 2+ pedidos pagados.
- “Activo” = compra en los últimos 90 días.

---

## 7. Roadmap propuesto

| Fase | Entrega | Días | Depende de |
|---|---|---|---|
| 0 | Saco y Tubo | 0,5 | Nada |
| 1 | `/admin/usuarios` + ficha + árbol | 2–3 | Nada |
| 2 | Informe de preferencias | 1–2 | Decisión sobre “no me gusta” |
| 3 | Ficha de gestor + árbol + conversión | 2 | Fase 1 (reutiliza consultas) |
| 4 | Cupones de gestor (modelo A o B) | 3–5 | Decisión de negocio |
| 5 | Dashboard `/admin` | 4–6 | Fases 1–4 para alimentar métricas |

Total: **2–3 semanas** de trabajo efectivo, en ese orden. Cada fase es desplegable por separado
y no rompe lo existente.

---

## 8. Decisiones que necesito antes de implementar

1. **Referidos multinivel:** ¿solo se visualiza el árbol o los niveles 2+ también generan
   puntos/comisión? Recomiendo **solo visualizar** y mantener la comisión directa actual: pagar
   varios niveles es un modelo multinivel con riesgo legal y de fraude, y no hace falta para el
   objetivo de medir.
2. **Cupones de gestor:** ¿modelo A (solicitud/aprobación), B (compra con CUP) o C (metas)?
   Si es B: ¿qué gana el gestor además de más ventas? ¿Comisión extra por cupón usado?
3. **“No me gusta”:** ¿añadimos el botón explícito o nos quedamos con reseñas bajas y
   cancelaciones? Recomiendo empezar por las señales existentes y añadir el botón si quieres
   medir intención negativa.
4. **Dashboard:** ¿gráficos SVG estáticos (rápidos, sin dependencias) o interactivos con
   tooltips (Recharts)? Recomiendo SVG para la primera versión.
5. **Alcance:** ¿todo en una entrega o por fases? Recomiendo fases 0–1 primero, que ya dan
   valor y no dependen de decisiones de negocio.

## 9. Riesgos

| Riesgo | Mitigación |
|---|---|
| Multinivel con pagos puede considerarse esquema piramidal | Mantener pagos solo al referidor directo; árbol solo informativo |
| Cupones filtrados o usados por el propio gestor | Topes, caducidad, no reembolso, auditoría y bloqueo de autocanje |
| Datos personales y árbol de referidos | Solo admin, sin exportación inicial, retención y borrado por cuenta |
| Consultas pesadas con muchos usuarios | Agregados en SQL, paginación, índices y presupuesto de consultas |
| Métricas mal definidas | Fijar definiciones antes de construir; una sola fuente por KPI |
| Migración de enum en producción | Migrar el tipo antes de desplegar la app; probar en preview |
| “No me gusta” sin datos suficientes | Mostrar mínimos de muestra y evitar rankings con 1 voto |
