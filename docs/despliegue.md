# Despliegue y rollback — MESIRVE

Checklist para publicar la tienda en Vercel con Supabase de producción. No
incluye credenciales: van en Vercel o en `.env.local`, nunca en el repo.

## 1. Variables de entorno

| Variable | Dónde | Nota |
|---|---|---|
| `DATABASE_URL` | Vercel | Pooler de **transacción** (6543) en serverless |
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel | URL del proyecto de producción |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Vercel | Clave pública; puede ir al navegador |
| `SUPABASE_SERVICE_ROLE_KEY` | Solo servidor | No exponer ni prefijar con `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_SITE_URL` | Vercel | Dominio HTTPS final, sin barra final |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Vercel | Número real con código de país |
| `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED` | Vercel | `true` solo con Google OAuth configurado |
| `RESEND_API_KEY` | Vercel | Cuando se active el email transaccional |
| `SENTRY_DSN` | Vercel | Cuando exista proyecto de Sentry |

`SUPABASE_ACCESS_TOKEN` y `SUPABASE_PROJECT_REF` son solo para tareas locales
del agente; no hacen falta en Vercel.

## 2. Supabase de producción

1. Crear el proyecto y copiar URL, anon key y cadena del pooler.
2. En **Authentication → URL Configuration**:
   - Site URL: `https://mesirve.com`
   - Redirect URLs: `https://mesirve.com/auth/callback`,
     `https://mesirve.com/en/auth/callback`,
     `https://mesirve.com/cuenta/restablecer`,
     `https://mesirve.com/en/cuenta/restablecer`.
   - Mantener `http://localhost:3000/**` solo para desarrollo.
3. Configurar **Google** como proveedor social (Client ID/Secret de Google
   Cloud). Sin esto, dejar `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=false`.
4. Configurar SMTP/Resend. La plantilla **Confirm signup** debe incluir
   `{{ .Token }}` para el código de 6 dígitos; **Reset password** debe incluir
   `{{ .ConfirmationURL }}`.
5. Aplicar el esquema y las políticas:

```bash
npm run db:migrate
npm run db:policies
npm run storage:setup
```

6. Crear el admin real con `ADMIN_EMAIL` y `ADMIN_PASSWORD` en `.env.local`:

```bash
npm run admin:seed
```

7. Cargar categorías y catálogo con el flujo real del admin
   (`/admin/catalogo/importar`) o con `data/categorias-mesirve.sql` y el CSV.
   Las fotos se suben después; el CSV omite `imagen_url` para no borrarlas al
   reimportar.

## 3. Despliegue

1. Verificar en local: `npm run typecheck`, `npm run lint`, `npm test` y `npm run build`.
2. Conectar el repo a Vercel y definir las variables de producción.
3. Desplegar primero un **Preview** y probar el flujo completo con un pedido
   real pequeño.
4. Apuntar el dominio y forzar HTTPS. HSTS solo se envía en producción.
5. Confirmar que `/api/health` responde `200` y que el sitemap y `robots.txt`
   usan el dominio real.

## 4. Prueba de humo

- [ ] `/` y `/en` cargan con el catálogo real.
- [ ] `/catalogo`, ficha de producto, combos y ofertas.
- [ ] Invitado puede navegar, pero `/finalizar` lo manda a `/cuenta`.
- [ ] Registro, código de email, login, logout y recuperación de contraseña.
- [ ] Favoritos de invitado se sincronizan al entrar a la cuenta.
- [ ] Checkout con datos precargados, zona, franja, pago y comprobante.
- [ ] El pedido aparece en `/pedidos` y en `/admin/pedidos`.
- [ ] Admin aprueba el pago y avanza el pedido hasta `delivered`.
- [ ] Repetir pedido rellena el carrito y el checkout revalida precios.
- [ ] `/terminos` y `/privacidad` en español e inglés.
- [ ] Manifest, service worker e instalación PWA en un teléfono real.
- [ ] Cabeceras de seguridad en producción (`nosniff`, `DENY`,
      `Referrer-Policy`, HSTS, CSP y `upgrade-insecure-requests`).

## 5. Rollback

- **Aplicación:** usar *Instant Rollback* de Vercel a la última versión estable.
- **Base de datos:** las migraciones son hacia adelante. Si un cambio rompe
  datos, restaurar desde el backup/PITR de Supabase y volver a aplicar las
  migraciones necesarias.
- **Catálogo:** no borrar productos ni categorías referenciadas; desactivar con
  `is_active` / `is_available`.
- **Auth:** si Google falla, poner `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=false` y
  mantener email/contraseña. Si el email falla, revisar SMTP/Resend antes de
  desplegar cambios de auth.
- **Pagos:** no aprobar pedidos con comprobantes dudosos; rechazar con motivo y
  pedir re-subida. El pedido conserva su historial.

## 6. Pendientes de lanzamiento

- Revisión legal de términos y privacidad.
- Fotos reales de los 200 productos y combos.
- Tarifas, zonas, franjas y datos de cobro reales.
- Número de WhatsApp real y capacidad de entrega.
- Google OAuth y SMTP/Resend configurados y probados.
- Dominio HTTPS y prueba de instalación PWA en un teléfono.
