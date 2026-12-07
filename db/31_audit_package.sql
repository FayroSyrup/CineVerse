
-- Helper package: remembers who is acting and writes audit rows.
-- The values live in the database session, so the app must set them before each change.

CREATE OR REPLACE PACKAGE audit_pkg AS
  PROCEDURE set_actor(p_actor VARCHAR2, p_reason VARCHAR2 DEFAULT NULL);
  PROCEDURE clear_actor;
  PROCEDURE set_cause(p_audit_id NUMBER);   -- used by cascade triggers
  PROCEDURE clear_cause;
  FUNCTION log_change(p_table  VARCHAR2,
                      p_row_id VARCHAR2,
                      p_op     VARCHAR2,
                      p_old    CLOB,
                      p_new    CLOB) RETURN NUMBER;
END audit_pkg;
/
SHOW ERRORS

CREATE OR REPLACE PACKAGE BODY audit_pkg AS
  g_actor  VARCHAR2(255);
  g_reason VARCHAR2(500);
  g_cause  NUMBER;

  PROCEDURE set_actor(p_actor VARCHAR2, p_reason VARCHAR2 DEFAULT NULL) IS
  BEGIN
    g_actor  := p_actor;
    g_reason := p_reason;
  END;

  PROCEDURE clear_actor IS
  BEGIN
    g_actor  := NULL;
    g_reason := NULL;
  END;

  PROCEDURE set_cause(p_audit_id NUMBER) IS
  BEGIN
    g_cause := p_audit_id;
  END;

  PROCEDURE clear_cause IS
  BEGIN
    g_cause := NULL;
  END;

  -- Compares old and new JSON and returns the names of columns that differ.
  -- CLOB values are compared without converting them to VARCHAR2.
  FUNCTION changed_columns(p_old CLOB, p_new CLOB) RETURN VARCHAR2 IS
    v_o        JSON_OBJECT_T;
    v_n        JSON_OBJECT_T;
    v_keys     JSON_KEY_LIST;
    v_oe       JSON_ELEMENT_T;
    v_ne       JSON_ELEMENT_T;
    v_old_text CLOB;
    v_new_text CLOB;
    v_list     VARCHAR2(1000);

    -- Releases temporary CLOBs created by JSON serialization.
    PROCEDURE free_temp(p_value IN OUT NOCOPY CLOB) IS
    BEGIN
      IF p_value IS NOT NULL
         AND DBMS_LOB.ISTEMPORARY(p_value) = 1 THEN
        DBMS_LOB.FREETEMPORARY(p_value);
      END IF;

      p_value := NULL;
    END;
  BEGIN
    v_o    := JSON_OBJECT_T.parse(p_old);
    v_n    := JSON_OBJECT_T.parse(p_new);
    v_keys := v_n.get_keys;

    FOR i IN 1 .. v_keys.COUNT LOOP
      v_oe := v_o.get(v_keys(i));
      v_ne := v_n.get(v_keys(i));

      v_old_text := v_oe.to_clob();
      v_new_text := v_ne.to_clob();

      IF DBMS_LOB.COMPARE(v_old_text, v_new_text) <> 0 THEN
        IF v_list IS NOT NULL THEN
          v_list := v_list || ',';
        END IF;

        v_list := v_list || v_keys(i);
      END IF;

      free_temp(v_old_text);
      free_temp(v_new_text);
    END LOOP;

    RETURN v_list;

  EXCEPTION
    WHEN OTHERS THEN
      free_temp(v_old_text);
      free_temp(v_new_text);
      RAISE;
  END changed_columns;

  -- Writes one audit row and returns its id.
  -- An UPDATE that changes no audited column is skipped (returns NULL).
  FUNCTION log_change(p_table  VARCHAR2,
                      p_row_id VARCHAR2,
                      p_op     VARCHAR2,
                      p_old    CLOB,
                      p_new    CLOB) RETURN NUMBER IS
    v_changed VARCHAR2(1000);
    v_id      NUMBER;
  BEGIN
    IF p_op = 'UPDATE' THEN
      v_changed := changed_columns(p_old, p_new);

      IF v_changed IS NULL THEN
        RETURN NULL;
      END IF;
    END IF;

    -- Not autonomous on purpose: if the user rolls back, the audit row rolls back too.
    INSERT INTO audit_log
      (table_name, row_id, operation, actor, db_user, reason, origin,
       caused_by_audit_id, txn_id, changed_columns, old_values, new_values)
    VALUES
      (p_table, p_row_id, p_op,
       NVL(g_actor, 'DB:' || SYS_CONTEXT('USERENV', 'SESSION_USER')),
       SYS_CONTEXT('USERENV', 'SESSION_USER'),
       g_reason,
       CASE WHEN g_cause IS NULL THEN 'DIRECT' ELSE 'CASCADE' END,
       g_cause,
       DBMS_TRANSACTION.LOCAL_TRANSACTION_ID,
       v_changed, p_old, p_new)
    RETURNING audit_id INTO v_id;

    RETURN v_id;
  END log_change;

END audit_pkg;
/
SHOW ERRORS
