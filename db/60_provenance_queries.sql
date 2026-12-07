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


PROMPT
PROMPT ===== Q6 (HOW) Status transitions of subscription 2 =====
-- Plan and end date before and after each change.
SELECT audit_id,
       TO_CHAR(changed_at, 'YYYY-MM-DD HH24:MI:SS') AS changed_at,
       operation, actor, reason, old_plan, new_plan, old_end_date, new_end_date
FROM v_audit_subscriptions
WHERE subscription_id = 2
ORDER BY audit_id;

PROMPT
PROMPT ===== Q7 (WHY) Every cascade change and the change that caused it =====
-- Shows which automatic changes happened because of which user action.
SELECT e.audit_id AS effect_id, e.table_name AS effect_table, e.row_id AS effect_row,
       e.changed_columns,
       c.audit_id AS cause_id, c.table_name AS cause_table, c.row_id AS cause_row,
       c.operation AS cause_op, c.actor, c.reason
FROM audit_log e
JOIN audit_log c ON c.audit_id = e.caused_by_audit_id
ORDER BY e.audit_id;

PROMPT
PROMPT ===== Q8 (WHY) Which rows were deleted, by whom, and what did they hold? =====
-- The log keeps the deleted data, so removed records can be explained and restored.
SELECT audit_id,
       TO_CHAR(changed_at, 'YYYY-MM-DD HH24:MI:SS') AS changed_at,
       table_name, row_id, actor, reason,
       DBMS_LOB.SUBSTR(old_values, 200, 1) AS deleted_data
FROM audit_log
WHERE operation = 'DELETE'
ORDER BY audit_id;

PROMPT
PROMPT ===== Q9 (HOW) Trace one transaction: closing the temporary account =====
-- All changes made together, found through the shared transaction id.
-- Expected: the user delete, the rating delete, and the movie average update.
SELECT a.audit_id, a.table_name, a.row_id, a.operation, a.origin, a.changed_columns, a.actor
FROM audit_log a
WHERE a.txn_id = (SELECT txn_id
                  FROM audit_log
                  WHERE table_name = 'USERS'
                    AND operation = 'DELETE'
                    AND JSON_VALUE(old_values, '$.email') = 'temp@example.com')
ORDER BY a.audit_id;

PROMPT
PROMPT ===== Q10 (WHERE) Activity summary by person and table =====
-- How many changes each actor made, on which table, and what kind.
SELECT actor, table_name, operation, COUNT(*) AS changes
FROM audit_log
GROUP BY actor, table_name, operation
ORDER BY actor, table_name, operation;