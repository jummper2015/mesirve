import postgres from "postgres";

const databaseUrl = process.env.DATABASE_URL;
const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? "";

if (!databaseUrl) {
  console.error("Falta DATABASE_URL.");
  process.exit(1);
}

if (!email || password.length < 8) {
  console.error(
    "Define ADMIN_EMAIL y ADMIN_PASSWORD (mínimo 8 caracteres) en .env.local.",
  );
  process.exit(1);
}

const sql = postgres(databaseUrl, { max: 1, prepare: false });

try {
  const [existing] = await sql`
    select id from auth.users where lower(email) = ${email} limit 1
  `;

  let userId = existing?.id;

  if (userId) {
    await sql`
      update auth.users
      set encrypted_password = extensions.crypt(${password}, extensions.gen_salt('bf')),
          email_confirmed_at = coalesce(email_confirmed_at, now()),
          updated_at = now()
      where id = ${userId}
    `;
    console.log("Usuario de Auth existente: contraseña actualizada.");
  } else {
    userId = crypto.randomUUID();

    await sql.begin(async (tx) => {
      await tx`
        insert into auth.users (
          instance_id, id, aud, role, email, encrypted_password,
          email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
          created_at, updated_at, confirmation_token, recovery_token,
          email_change_token_new, email_change
        ) values (
          '00000000-0000-0000-0000-000000000000',
          ${userId},
          'authenticated',
          'authenticated',
          ${email},
          extensions.crypt(${password}, extensions.gen_salt('bf')),
          now(),
          '{"provider":"email","providers":["email"]}'::jsonb,
          '{}'::jsonb,
          now(),
          now(),
          '',
          '',
          '',
          ''
        )
      `;

      await tx`
        insert into auth.identities (
          id, user_id, provider_id, identity_data, provider,
          last_sign_in_at, created_at, updated_at
        ) values (
          ${userId},
          ${userId},
          ${userId},
          ${tx.json({ sub: userId, email, email_verified: true, phone_verified: false })},
          'email',
          now(),
          now(),
          now()
        )
      `;
    });

    console.log("Usuario de Auth creado.");
  }

  await sql`
    insert into profiles (id, email, is_admin)
    values (${userId}, ${email}, true)
    on conflict (id) do update
      set email = excluded.email,
          is_admin = true,
          updated_at = now()
  `;

  console.log(`Admin listo: ${email} (${userId})`);
} catch (error) {
  console.error("No se pudo crear el admin:", error.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
