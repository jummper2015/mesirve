import postgres from "postgres";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error("Falta DATABASE_URL.");
  process.exit(1);
}

const BUCKET = "payment-proofs";
const IMAGE_BUCKET = "product-images";
const sql = postgres(databaseUrl, { max: 1, prepare: false });

try {
  await sql.unsafe(`
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      '${BUCKET}',
      '${BUCKET}',
      false,
      5242880,
      array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
    )
    on conflict (id) do update
      set public = false,
          file_size_limit = 5242880,
          allowed_mime_types = excluded.allowed_mime_types
  `);

  await sql.unsafe(
    `drop policy if exists "mesirve proof upload" on storage.objects`,
  );
  await sql.unsafe(`
    create policy "mesirve proof upload"
    on storage.objects
    for insert
    to anon
    with check (bucket_id = '${BUCKET}')
  `);

  await sql.unsafe(
    `drop policy if exists "mesirve proof read" on storage.objects`,
  );
  await sql.unsafe(`
    create policy "mesirve proof read"
    on storage.objects
    for select
    to authenticated
    using (bucket_id = '${BUCKET}')
  `);

  await sql.unsafe(
    `drop policy if exists "mesirve proof delete" on storage.objects`,
  );
  await sql.unsafe(`
    create policy "mesirve proof delete"
    on storage.objects
    for delete
    to authenticated
    using (bucket_id = '${BUCKET}')
  `);

  // Fotos del catálogo: lectura pública por URL, escritura solo para el admin.
  await sql.unsafe(`
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      '${IMAGE_BUCKET}',
      '${IMAGE_BUCKET}',
      true,
      4194304,
      array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
    )
    on conflict (id) do update
      set public = true,
          file_size_limit = 4194304,
          allowed_mime_types = excluded.allowed_mime_types
  `);

  await sql.unsafe(
    `drop policy if exists "mesirve product image write" on storage.objects`,
  );
  await sql.unsafe(`
    create policy "mesirve product image write"
    on storage.objects
    for insert
    to authenticated
    with check (bucket_id = '${IMAGE_BUCKET}')
  `);

  await sql.unsafe(
    `drop policy if exists "mesirve product image update" on storage.objects`,
  );
  await sql.unsafe(`
    create policy "mesirve product image update"
    on storage.objects
    for update
    to authenticated
    using (bucket_id = '${IMAGE_BUCKET}')
    with check (bucket_id = '${IMAGE_BUCKET}')
  `);

  await sql.unsafe(
    `drop policy if exists "mesirve product image delete" on storage.objects`,
  );
  await sql.unsafe(`
    create policy "mesirve product image delete"
    on storage.objects
    for delete
    to authenticated
    using (bucket_id = '${IMAGE_BUCKET}')
  `);

  console.log(
    `Bucket "${BUCKET}" listo: privado, 5 MB, JPG/PNG/WebP/PDF.`,
  );
  console.log(
    `Bucket "${IMAGE_BUCKET}" listo: público, 4 MB, JPG/PNG/WebP/AVIF.`,
  );
} catch (error) {
  console.error("No se pudo preparar el bucket:", error.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
