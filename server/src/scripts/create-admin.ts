import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { getDatabasePool } from '../config/database.js';
import { hashPassword } from '../auth/security.js';

dotenv.config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)) });

async function promptHiddenPassword(): Promise<string> {
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new Error('Run this command in an interactive terminal so the password can be entered without echo.');
  }

  stdout.write('Password (minimum 12 characters): ');
  stdin.setRawMode(true);
  stdin.resume();
  const chunks: Buffer[] = [];

  try {
    for await (const chunk of stdin) {
      const input = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      for (const byte of input) {
        if (byte === 3) throw new Error('Password entry cancelled.');
        if (byte === 13 || byte === 10) {
          stdout.write('\n');
          return Buffer.concat(chunks).toString('utf8');
        }
        if (byte === 8 || byte === 127) {
          if (chunks.length) chunks.pop();
          continue;
        }
        chunks.push(Buffer.from([byte]));
      }
    }
    throw new Error('Password entry was interrupted.');
  } finally {
    stdin.setRawMode(false);
    stdin.pause();
  }
}

async function readAdminDetails(): Promise<{ name: string; email: string; password: string }> {
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new Error('Run this command in an interactive terminal. Do not pass passwords as command-line arguments.');
  }

  const prompt = createInterface({ input: stdin, output: stdout });
  let name: string;
  let email: string;
  try {
    name = (await prompt.question('Administrator name: ')).trim();
    email = (await prompt.question('Administrator email: ')).trim().toLowerCase();
  } finally {
    prompt.close();
  }
  const password = await promptHiddenPassword();
  if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new Error('Enter a name of at most 120 characters and a valid email address.');
  }
  if (Buffer.byteLength(password, 'utf8') < 12 || Buffer.byteLength(password, 'utf8') > 1024) {
    throw new Error('The initial admin password must be between 12 and 1024 bytes.');
  }
  return { name, email, password };
}

async function main(): Promise<void> {
  const { name, email, password } = await readAdminDetails();
  const pool = getDatabasePool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [7_349_201]);
    const existing = await client.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM users WHERE role = 'administrator'`,
    );
    if (Number(existing.rows[0].count) > 0) {
      throw new Error('An administrator already exists. This setup command only creates the first administrator.');
    }

    const passwordHash = await hashPassword(password);
    await client.query(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ($1, $2, $3, 'administrator')`,
      [name, email, passwordHash],
    );
    await client.query('COMMIT');
    console.log(`Administrator account created for ${email}.`);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Could not create administrator.');
  process.exitCode = 1;
});
