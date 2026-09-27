import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

// Cliente único (misma DATABASE_URL que el backend Rust; la DB se comparte
// durante la convivencia). `postgres` de porsager anda nativo en Bun.
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL es obligatoria');

const cliente = postgres(url, { max: 10 });
export const db = drizzle(cliente);
