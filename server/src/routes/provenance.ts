// Ready made provenance answers (the same ideas as db/60_provenance_queries.sql).
import { Router } from 'express';
import { requireAdmin, requireAuth } from '../auth';
import { query } from '../db';
import { idParam } from '../http';
import { shapeAudit } from './audit';

export const provenanceRouter = Router();
provenanceRouter.use(requireAuth, requireAdmin);

// WHY: every automatic change and the user action that caused it (Q7).
provenanceRouter.get('/cascades', async (_req, res) => {
  const rows = await query(
    `SELECT e.audit_id AS effect_id, e.changed_at, e.table_name AS effect_table,
            e.row_id AS effect_row, e.changed_columns,
            c.audit_id AS cause_id, c.table_name AS cause_table, c.row_id AS cause_row,
            c.operation AS cause_op, c.actor, c.reason
     FROM audit_log e
     JOIN audit_log c ON c.audit_id = e.caused_by_audit_id
     ORDER BY e.audit_id`,
  );
  res.json(rows);
});

// WHY: deleted rows, who deleted them, and what they held (Q8).
provenanceRouter.get('/deletions', async (_req, res) => {
  const rows = await query(
    `SELECT audit_id, changed_at, table_name, row_id, actor, reason, old_values
     FROM audit_log WHERE operation = 'DELETE' ORDER BY audit_id`,
  );
  res.json(rows.map(shapeAudit));
});

// WHERE: how many changes each person made, per table and kind (Q10).
provenanceRouter.get('/activity', async (_req, res) => {
  const rows = await query(
    `SELECT actor, table_name, operation, COUNT(*) AS changes
     FROM audit_log GROUP BY actor, table_name, operation
     ORDER BY actor, table_name, operation`,
  );
  res.json(rows);
});

// HOW: how a movie average reached its value, step by step (Q2).
provenanceRouter.get('/movies/:id/average-history', async (req, res) => {
  const rows = await query(
    `SELECT m.audit_id, m.changed_at, m.old_avg_rating, m.new_avg_rating,
            m.old_rating_count, m.new_rating_count,
            c.operation AS rating_op,
            JSON_VALUE(c.new_values, '$.rating_value' RETURNING NUMBER) AS rating_added,
            c.actor AS rated_by
     FROM v_audit_movies m
     JOIN audit_log c ON c.audit_id = m.caused_by_audit_id
     WHERE m.movie_id = :id AND m.origin = 'CASCADE'
     ORDER BY m.audit_id`,
    { id: idParam(req.params.id) },
  );
  res.json(rows);
});