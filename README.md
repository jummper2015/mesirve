# MESIRVE

Tienda de productos y combos con **comprador en el exterior y entrega en Cuba**.
El cliente elige, paga en su moneda desde su país y nosotros entregamos en Cuba.
Suma puntos en cada compra e invita a otros.

## Stack

| Capa | Tecnología |
|---|---|
| Framework | Next.js 16 (App Router) + React 19 + TypeScript |
| Estilos | Tailwind CSS v4 + design system propio |
| i18n | next-intl (es / en, `as-needed`) |
| Base de datos | Postgres (Supabase) + Drizzle ORM |
| Auth | Supabase Auth (email verificado) |
| Imágenes | Cloudinary |
| Email | Resend |
| Deploy | Vercel |

## Requisitos

- Node 20+ (probado con 24)
- Postgres accesible (Supabase `mesirve-dev`)

## Arranque

```bash
cp .env.example .env.local   # completar DATABASE_URL y claves
npm install
npm run db:migrate           # aplica drizzle/*.sql
npm run db:seed              # catálogo de ejemplo, zonas, métodos de pago
npm run dev                  # http://localhost:3000
```

`DATABASE_URL` debe usar el **pooler** de Supabase, no la conexión directa (que es solo IPv6):

```env
# Local / servidor Node persistente: pooler de sesión
DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-1-<region>.pooler.supabase.com:5432/postgres

# Serverless (Vercel): pooler de transacción
# DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-1-<region>.pooler.supabase.com:6543/postgres
```

En desarrollo el pooler de transacción (6543) dio `statement timeout` intermitente; el de sesión (5432) es estable con un cliente persistente.

## Autenticación de clientes

- Supabase Auth con email/contraseña; el perfil se crea solo con el trigger de `supabase/policies.sql`.
- El registro verifica con un código de 6 dígitos: la plantilla **Confirm signup** de Supabase debe incluir `{{ .Token }}` (no solo el enlace).
- La recuperación de contraseña usa **Reset password** con `{{ .ConfirmationURL }}` y vuelve por `/auth/callback`.
- Google OAuth queda desactivado por defecto. Configura el proveedor en Supabase y define `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`.
- `NEXT_PUBLIC_SITE_URL` debe ser el dominio HTTPS final: Supabase lo usa para los callbacks de Google y recuperación.
- Aplica las políticas RLS con `npm run db:policies` después de migrar.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm run typecheck` | TypeScript sin emitir |
| `npm run lint` | ESLint |
| `npm test` | Tests unitarios con Vitest |
| `npm run db:generate` | Genera migración desde `src/db/schema.ts` |
| `npm run db:migrate` | Aplica migraciones |
| `npm run db:push` | Sincroniza esquema sin migración (solo dev) |
| `npm run db:seed` | Datos iniciales |
| `npm run db:check` | Verifica la conexión sin mostrar credenciales |
| `npm run db:policies` | Aplica RLS desde `supabase/policies.sql` |
| `npm run db:reset` | Borra, migra y siembra (solo desarrollo) |
| `npm run db:studio` | Drizzle Studio |

## Producción

- Define `NEXT_PUBLIC_SITE_URL` con el dominio real (`https://mesirve.com`): alimenta canonical, hreflang, sitemap y robots.
- `GET /api/health` responde `200` con `{ ok: true }` si la base responde y `503` si no. Úsalo en el monitor de uptime.
- `robots.txt` y `sitemap.xml` se generan solos; el sitemap revalida cada hora y excluye admin, API, carrito, checkout y seguimiento.
- Las cabeceras de seguridad y la CSP base se aplican desde `next.config.ts`; HSTS y `upgrade-insecure-requests` solo se envían en producción con dominio HTTPS.
- Checklist de despliegue, prueba de humo y rollback: [`docs/despliegue.md`](docs/despliegue.md).

## Estructura

```
src/
  app/[locale]/          rutas (root layout con i18n)
  components/
    layout/              header, footer, bottom nav
    catalog/             tarjetas de producto y combo
    ui/                  design system
  db/
    schema.ts            28 tablas
    index.ts             cliente Drizzle
    seed.ts              datos iniciales
  i18n/                  routing, request, navigation
  lib/                   moneda, catálogo, utilidades
messages/                es.json, en.json
drizzle/                 migraciones SQL
```

## Decisiones fijadas

- **Precio base USD en centavos enteros.** La tasa se congela por pedido (`fx_rate_used`).
- **Sin margen de cambio.** Si el costo real lo exige, se activa en `settings` sin tocar código.
- **Puntos = libro mayor inmutable** (`points_ledger`), nunca un campo saldo.
- **Stock = disponibilidad manual.**
- **Pago manual**: comprobante + aprobación del admin. Sin pasarela en el MVP.
- **Comprador ≠ receptor** en todo el modelo de datos.
- **Email verificado**; el teléfono se valida en la primera entrega.

## Estado

Ver [PROGRESO.md](./PROGRESO.md).
