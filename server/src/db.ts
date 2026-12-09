// Database pool and the helper that tells Oracle who is making a change.
import oracledb from 'oracledb';
import { env } from './env';

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;
oracledb.fetchAsString = [oracledb.CLOB]; // CLOB columns come back as normal text

export type Row = Record<string, any>;

let pool: oracledb.Pool | undefined;

export async function startPool(): Promise<void> {
  pool = await oracledb.createPool({
    user: env.db.user,
    password: env.db.password,
    connectString: env.db.connectString,
    poolMin: 1,
    poolMax: 5,
  });
}

export async function stopPool(): Promise<void> {
  await pool?.close(0);
}

async function getConnection(): Promise<oracledb.Connection> {
  if (!pool) {
    throw new Error('Database pool is not started');
  }
  return pool.getConnection();
}

// Oracle returns column names in capitals. The API uses lower case.
function lower(row: Record<string, unknown>): Row {
  const out: Row = {};
  for (const [key, value] of Object.entries(row)) {
    out[key.toLowerCase()] = value;
  }
  return out;
}

// Read only queries. No actor is needed because nothing is changed.
export async function query(sql: string, binds: oracledb.BindParameters = {}): Promise<Row[]> {
  const conn = await getConnection();
  try {
    const result = await conn.execute<Record<string, unknown>>(sql, binds);
    return (result.rows ?? []).map(lower);
  } finally {
    await conn.close();
  }
}

// Oracle error numbers that mean "package state was reset" (after a database rebuild).
const STALE_STATE = [4061, 4062, 4065, 4068];

async function setActor(conn: oracledb.Connection, actor: string, reason: string | null): Promise<void> {
  const sql = 'BEGIN audit_pkg.set_actor(:actor, :reason); END;';
  const binds = { actor, reason: { val: reason, type: oracledb.STRING } };
  try {
    await conn.execute(sql, binds);
  } catch (err) {
    if (STALE_STATE.includes((err as { errorNum?: number }).errorNum ?? 0)) {
      await conn.execute(sql, binds); // try once more with fresh package state
    } else {
      throw err;
    }
  }
}

// Every change goes through here, in one transaction:
// 1. set who is acting and why  2. run the change  3. commit  4. clear the actor
// The triggers read the actor, so the audit log shows the real app user.
export async function withAudit<T>(
  actor: string,
  reason: string | null,
  work: (conn: oracledb.Connection) => Promise<T>,
): Promise<T> {
  const conn = await getConnection();
  try {
    await setActor(conn, actor, reason);
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback().catch(() => undefined);
    throw err;
  } finally {
    await conn.execute('BEGIN audit_pkg.clear_actor; END;').catch(() => undefined);
    await conn.close();
  }
}