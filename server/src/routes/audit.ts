// Reading the audit log. Admin only.
import { Router } from 'express';
import oracledb from 'oracledb';
import { requireAdmin, requireAuth } from '../auth';
import { query, type Row } from '../db';
import { HttpError, idParam, str } from '../http';

export const auditRouter = Router();
auditRouter.use(requireAuth, requireAdmin);

function parseJson(value: unknown): unknown {
  if (typeof value !== 'string') return null;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

// Turns the JSON text columns into real objects.
export function shapeAudit(row: Row): Row {
  return { ...row, old_values: parseJson(row.old_values), new_values: parseJson(row.new_values) };
}

const LIST_COLUMNS = `audit_id, table_name, row_id, operation, changed_at, actor, reason,
       origin, caused_by_audit_id, txn_id, changed_columns`;

// Filters for the GUI: tables and people that appear in the log.
auditRouter.get('/filters', async (_req, res) => {
  const tables = await query('SELECT DISTINCT table_name FROM audit_log ORDER BY table_name');
  const actors = await query('SELECT DISTINCT actor FROM audit_log ORDER BY actor');
  res.json({ tables: tables.map((r) => r.table_name), actors: actors.map((r) => r.actor) });
});

// List with filters: table, actor, operation, origin, row, from, to (YYYY-MM-DD).
auditRouter.get('/', async (req, res) => {
  const where: string[] = [];
  const binds: Record<string, unknown> = {};

  const table = str(req.query.table);
  const actor = str(req.query.actor);
  const operation = str(req.query.operation);
  const origin = str(req.query.origin);
  const rowId = str(req.query.row);
  const from = str(req.query.from);
  const to = str(req.query.to);

  if (table) { where.push('table_name = :tbl'); binds.tbl = table.toUpperCase(); }
  if (actor) { where.push('actor = :actor'); binds.actor = actor; }
  if (operation) { where.push('operation = :op'); binds.op = operation.toUpperCase(); }
  if (origin) { where.push('origin = :origin'); binds.origin = origin.toUpperCase(); }
  if (rowId) { where.push('row_id = :rowid'); binds.rowid = rowId; }
  for (const [label, value] of [['from', from], ['to', to]] as const) {
    if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new HttpError(400, `${label} must look like 2025-01-31`);
    }
  }
  if (from) { where.push("changed_at >= TO_TIMESTAMP(:from_date, 'YYYY-MM-DD')"); binds.from_date = from; }
  if (to) { where.push("changed_at < TO_TIMESTAMP(:to_date, 'YYYY-MM-DD') + 1"); binds.to_date = to; }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const page = Math.max(Number(req.query.page) || 1, 1);

  const total = await query(
    `SELECT COUNT(*) AS total FROM audit_log ${clause}`,
    binds as oracledb.BindParameters,
  );
  const rows = await query(
    `SELECT ${LIST_COLUMNS} FROM audit_log ${clause}
     ORDER BY audit_id DESC OFFSET :off ROWS FETCH NEXT :lim ROWS ONLY`,
    { ...binds, off: (page - 1) * limit, lim: limit } as oracledb.BindParameters,
  );
  res.json({ total: total[0].total, page, limit, rows });
});

// The full history of one record, oldest first (a visual timeline in the GUI).
auditRouter.get('/record/:table/:rowId', async (req, res) => {
  const rows = await query(
    `SELECT ${LIST_COLUMNS}, old_values, new_values FROM audit_log
     WHERE table_name = :tbl AND row_id = :rowid ORDER BY audit_id`,
    { tbl: String(req.params.table).toUpperCase(), rowid: String(req.params.rowId) },
  );
  res.json(rows.map(shapeAudit));
});

// All changes made in one database transaction.
auditRouter.get('/txn/:txnId', async (req, res) => {
  const rows = await query(
    `SELECT ${LIST_COLUMNS}, old_values, new_values FROM audit_log
     WHERE txn_id = :txn ORDER BY audit_id`,
    { txn: String(req.params.txnId) },
  );
  res.json(rows.map(shapeAudit));
});

// One change, the change that caused it, and the changes it caused.
auditRouter.get('/:id', async (req, res) => {
  const id = idParam(req.params.id);
  const rows = await query(
    `SELECT ${LIST_COLUMNS}, old_values, new_values FROM audit_log WHERE audit_id = :id`,
    { id },
  );
  if (rows.length === 0) throw new HttpError(404, 'Audit record not found');
  const change = shapeAudit(rows[0]);

  let cause: Row | null = null;
  if (change.caused_by_audit_id) {
    const causeRows = await query(
      `SELECT ${LIST_COLUMNS}, old_values, new_values FROM audit_log WHERE audit_id = :cid`,
      { cid: change.caused_by_audit_id },
    );
    cause = causeRows[0] ? shapeAudit(causeRows[0]) : null;
  }
  const effects = await query(
    `SELECT ${LIST_COLUMNS}, old_values, new_values FROM audit_log
     WHERE caused_by_audit_id = :id ORDER BY audit_id`,
    { id },
  );
  res.json({ change, cause, effects: effects.map(shapeAudit) });
});