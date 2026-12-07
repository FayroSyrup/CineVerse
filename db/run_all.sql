
-- Builds the whole database from zero.
-- Run it from inside the db folder (see scripts/reset-db.sh).

SET DEFINE OFF
SET SQLBLANKLINES ON
SET ECHO ON
SET FEEDBACK ON
SET SERVEROUTPUT ON SIZE UNLIMITED

WHENEVER OSERROR EXIT FAILURE
WHENEVER SQLERROR EXIT SQL.SQLCODE

PROMPT
PROMPT ===== 1. DROP OLD OBJECTS =====
@@00_drop_all.sql

PROMPT
PROMPT ===== 2. CREATE TABLES =====
@@10_core_tables.sql
@@11_movie_tables.sql
@@12_user_tables.sql
@@13_movie_extra_tables.sql

PROMPT
PROMPT ===== 3. LOAD SAMPLE DATA =====
@@20_seed_basic.sql
@@21_seed_activity.sql

PROMPT
PROMPT ===== 4. CREATE AUDIT INFRASTRUCTURE =====
@@30_audit_log.sql
@@31_audit_package.sql
@@32_audit_views.sql

PROMPT
PROMPT ===== 5. CREATE AUDIT TRIGGERS =====
@@40_trg_movies.sql
@@41_trg_ratings.sql
@@42_trg_earnings.sql
@@43_trg_user_data.sql
@@44_trg_misc.sql
@@45_trg_communities.sql

PROMPT
PROMPT ===== 5A. VERIFY COMPILED OBJECTS =====

DECLARE
  v_invalid NUMBER;
BEGIN
  SELECT COUNT(*)
  INTO v_invalid
  FROM user_objects
  WHERE status = 'INVALID'
    AND object_type IN (
      'VIEW',
      'PACKAGE',
      'PACKAGE BODY',
      'TRIGGER',
      'PROCEDURE',
      'FUNCTION'
    );

  IF v_invalid > 0 THEN
    DBMS_OUTPUT.PUT_LINE(
      'Invalid database objects detected: ' || v_invalid
    );

    FOR e IN (
      SELECT name, type, line, position, text
      FROM user_errors
      ORDER BY name, sequence
    ) LOOP
      DBMS_OUTPUT.PUT_LINE(
        e.type || ' ' || e.name ||
        ' line ' || e.line ||
        ', position ' || e.position ||
        ': ' || e.text
      );
    END LOOP;

    RAISE_APPLICATION_ERROR(
      -20002,
      'Database build stopped because invalid objects exist.'
    );
  END IF;

  DBMS_OUTPUT.PUT_LINE('All database objects compiled successfully.');
END;
/

PROMPT
PROMPT ===== 6. GENERATE DEMO AUDIT HISTORY =====
@@50_demo_activity.sql

PROMPT
PROMPT ===== DATABASE BUILD FINISHED =====
