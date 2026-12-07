-- Provenance queries for CineVerse (CSE464).
-- Run AFTER run_all.sql has built the database and demo history.
--   Why   = justification: why does a value exist or change?
--   Where = lineage: which rows, tables and people did it come from?
--   How   = derivation: how did the value evolve step by step?
-- Rows loaded by the seed script were added before auditing started,
-- so they have no audit history until someone changes them.

SET LINESIZE 220
SET PAGESIZE 60
SET LONG 4000
SET TRIMSPOOL ON
SET ECHO ON
SET FEEDBACK ON
SET DEFINE OFF
SET SQLBLANKLINES ON
COL changed_at FORMAT A19
COL actor FORMAT A22
COL reason FORMAT A32
COL changed_columns FORMAT A24
COL table_name FORMAT A20
COL row_id FORMAT A8
COL deleted_data FORMAT A60

PROMPT
PROMPT ===== Q1 (WHY) Why was movie 1 (The Dark Knight) changed? =====
-- Lists every change to one movie with the person, the reason, and the change
-- that caused it. Cascade rows point to the rating change behind them.
SELECT m.audit_id,
       TO_CHAR(m.changed_at, 'YYYY-MM-DD HH24:MI:SS') AS changed_at,
       m.operation, m.changed_columns, m.actor, m.reason, m.origin,
       c.table_name AS cause_table, c.row_id AS cause_row, c.operation AS cause_op
FROM v_audit_movies m
LEFT JOIN audit_log c ON c.audit_id = m.caused_by_audit_id
WHERE m.movie_id = 1
ORDER BY m.audit_id;

PROMPT
PROMPT ===== Q2 (HOW) How did Interstellar's average rating reach its current value? =====
-- Each cascade step shows the old and new average, and the rating that caused it.
SELECT TO_CHAR(m.changed_at, 'YYYY-MM-DD HH24:MI:SS') AS changed_at,
       m.old_avg_rating, m.new_avg_rating,
       m.old_rating_count, m.new_rating_count,
       c.operation AS rating_op,
       JSON_VALUE(c.new_values, '$.rating_value' RETURNING NUMBER) AS rating_added,
       c.actor AS rated_by
FROM v_audit_movies m
JOIN audit_log c ON c.audit_id = m.caused_by_audit_id
WHERE m.movie_id = 4 AND m.origin = 'CASCADE'
ORDER BY m.audit_id;

PROMPT
PROMPT ===== Q3 (WHERE) Which ratings does Interstellar's average come from? =====
-- Lineage: the current source rows, who rated, and who recorded each row.
-- recorded_by is empty for rows loaded before auditing started.
SELECT r.rating_id, u.name AS rater, r.rating_value,
       a.actor AS recorded_by,
       TO_CHAR(a.changed_at, 'YYYY-MM-DD HH24:MI:SS') AS recorded_at
FROM ratings r
JOIN users u ON u.user_id = r.user_id
LEFT JOIN audit_log a
       ON a.table_name = 'RATINGS'
      AND a.row_id = TO_CHAR(r.rating_id)
      AND a.operation = 'INSERT'
WHERE r.movie_id = 4
ORDER BY r.rating_id;

PROMPT
PROMPT ===== Q4 (WHERE) Everything the admin did, on any table =====
-- Actor trace: all actions by one user, with table, row and stated reason.
SELECT audit_id,
       TO_CHAR(changed_at, 'YYYY-MM-DD HH24:MI:SS') AS changed_at,
       table_name, row_id, operation, origin, reason
FROM audit_log
WHERE actor = 'admin@cineverse.com'
ORDER BY audit_id;

PROMPT
PROMPT ===== Q5 (HOW) Life of rating 1: how did it change? =====
-- Before and after values of one record, in time order.
SELECT audit_id,
       TO_CHAR(changed_at, 'YYYY-MM-DD HH24:MI:SS') AS changed_at,
       operation, actor, reason, old_rating, new_rating
FROM v_audit_ratings
WHERE rating_id = 1
ORDER BY audit_id;