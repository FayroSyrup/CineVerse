-- Logs community changes (total_members is a derived value).
CREATE OR REPLACE TRIGGER trg_audit_fan_communities
AFTER INSERT OR UPDATE OR DELETE ON fan_communities
FOR EACH ROW
DECLARE
  v_old CLOB;
  v_new CLOB;
  v_op  VARCHAR2(6);
  v_id  NUMBER;
BEGIN
  IF INSERTING OR UPDATING THEN
    SELECT JSON_OBJECT('community_id' VALUE :NEW.community_id, 'platform' VALUE :NEW.platform,
             'creation_date' VALUE :NEW.creation_date, 'total_members' VALUE :NEW.total_members)
    INTO v_new FROM dual;
  END IF;
  IF UPDATING OR DELETING THEN
    SELECT JSON_OBJECT('community_id' VALUE :OLD.community_id, 'platform' VALUE :OLD.platform,
             'creation_date' VALUE :OLD.creation_date, 'total_members' VALUE :OLD.total_members)
    INTO v_old FROM dual;
  END IF;

  v_op := CASE WHEN INSERTING THEN 'INSERT' WHEN UPDATING THEN 'UPDATE' ELSE 'DELETE' END;
  v_id := audit_pkg.log_change('FAN_COMMUNITIES',
                               TO_CHAR(NVL(:NEW.community_id, :OLD.community_id)),
                               v_op, v_old, v_new);
END;
/
SHOW ERRORS

-- Logs joins and leaves, then recalculates total_members (cascade).
-- Compound trigger for the same reason as the ratings trigger.
CREATE OR REPLACE TRIGGER trg_audit_user_communities
FOR INSERT OR UPDATE OR DELETE ON user_fan_communities
COMPOUND TRIGGER

  TYPE t_map IS TABLE OF NUMBER INDEX BY PLS_INTEGER;
  g_cause    t_map;   -- community_id -> audit id of the join or leave
  e_mutating EXCEPTION;
  PRAGMA EXCEPTION_INIT(e_mutating, -4091);
  v_old CLOB;
  v_new CLOB;
  v_op  VARCHAR2(6);
  v_id  NUMBER;

  AFTER EACH ROW IS
  BEGIN
    v_old := NULL;
    v_new := NULL;
    IF INSERTING OR UPDATING THEN
      SELECT JSON_OBJECT('user_id' VALUE :NEW.user_id, 'community_id' VALUE :NEW.community_id)
      INTO v_new FROM dual;
    END IF;
    IF UPDATING OR DELETING THEN
      SELECT JSON_OBJECT('user_id' VALUE :OLD.user_id, 'community_id' VALUE :OLD.community_id)
      INTO v_old FROM dual;
    END IF;

    v_op := CASE WHEN INSERTING THEN 'INSERT' WHEN UPDATING THEN 'UPDATE' ELSE 'DELETE' END;
    v_id := audit_pkg.log_change('USER_FAN_COMMUNITIES',
              TO_CHAR(NVL(:NEW.user_id, :OLD.user_id)) || '-' ||
              TO_CHAR(NVL(:NEW.community_id, :OLD.community_id)),
              v_op, v_old, v_new);

    IF v_id IS NOT NULL THEN
      g_cause(NVL(:NEW.community_id, :OLD.community_id)) := v_id;
      IF UPDATING AND :OLD.community_id <> :NEW.community_id THEN
        g_cause(:OLD.community_id) := v_id;
      END IF;
    END IF;
  END AFTER EACH ROW;

  AFTER STATEMENT IS
    v_cid PLS_INTEGER;
    v_cnt NUMBER;
  BEGIN
    v_cid := g_cause.FIRST;
    WHILE v_cid IS NOT NULL LOOP
      BEGIN
        SELECT COUNT(*) INTO v_cnt FROM user_fan_communities WHERE community_id = v_cid;

        audit_pkg.set_cause(g_cause(v_cid));
        UPDATE fan_communities
        SET total_members = v_cnt
        WHERE community_id = v_cid AND total_members <> v_cnt;
        audit_pkg.clear_cause;
      EXCEPTION
        WHEN e_mutating THEN
          -- The whole community is being deleted, so there is nothing to update.
          audit_pkg.clear_cause;
        WHEN OTHERS THEN
          audit_pkg.clear_cause;
          RAISE;
      END;
      v_cid := g_cause.NEXT(v_cid);
    END LOOP;
    g_cause.DELETE;
  END AFTER STATEMENT;

END trg_audit_user_communities;
/
SHOW ERRORS