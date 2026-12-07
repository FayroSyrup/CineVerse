-- Watch lists.
CREATE OR REPLACE TRIGGER trg_audit_watch_lists
AFTER INSERT OR UPDATE OR DELETE ON watch_lists
FOR EACH ROW
DECLARE
  v_old CLOB;
  v_new CLOB;
  v_op  VARCHAR2(6);
  v_id  NUMBER;
BEGIN
  IF INSERTING OR UPDATING THEN
    SELECT JSON_OBJECT('watch_list_id' VALUE :NEW.watch_list_id, 'user_id' VALUE :NEW.user_id,
             'movie_id' VALUE :NEW.movie_id, 'added_date' VALUE :NEW.added_date)
    INTO v_new FROM dual;
  END IF;
  IF UPDATING OR DELETING THEN
    SELECT JSON_OBJECT('watch_list_id' VALUE :OLD.watch_list_id, 'user_id' VALUE :OLD.user_id,
             'movie_id' VALUE :OLD.movie_id, 'added_date' VALUE :OLD.added_date)
    INTO v_old FROM dual;
  END IF;

  v_op := CASE WHEN INSERTING THEN 'INSERT' WHEN UPDATING THEN 'UPDATE' ELSE 'DELETE' END;
  v_id := audit_pkg.log_change('WATCH_LISTS', TO_CHAR(NVL(:NEW.watch_list_id, :OLD.watch_list_id)),
                               v_op, v_old, v_new);
END;
/
SHOW ERRORS

-- Movie promotions.
CREATE OR REPLACE TRIGGER trg_audit_promotions
AFTER INSERT OR UPDATE OR DELETE ON movie_promotions
FOR EACH ROW
DECLARE
  v_old CLOB;
  v_new CLOB;
  v_op  VARCHAR2(6);
  v_id  NUMBER;
BEGIN
  IF INSERTING OR UPDATING THEN
    SELECT JSON_OBJECT('promotion_id' VALUE :NEW.promotion_id, 'movie_id' VALUE :NEW.movie_id,
             'promotion_type' VALUE :NEW.promotion_type, 'start_date' VALUE :NEW.start_date,
             'end_date' VALUE :NEW.end_date, 'budget' VALUE :NEW.budget)
    INTO v_new FROM dual;
  END IF;
  IF UPDATING OR DELETING THEN
    SELECT JSON_OBJECT('promotion_id' VALUE :OLD.promotion_id, 'movie_id' VALUE :OLD.movie_id,
             'promotion_type' VALUE :OLD.promotion_type, 'start_date' VALUE :OLD.start_date,
             'end_date' VALUE :OLD.end_date, 'budget' VALUE :OLD.budget)
    INTO v_old FROM dual;
  END IF;

  v_op := CASE WHEN INSERTING THEN 'INSERT' WHEN UPDATING THEN 'UPDATE' ELSE 'DELETE' END;
  v_id := audit_pkg.log_change('MOVIE_PROMOTIONS',
                               TO_CHAR(NVL(:NEW.promotion_id, :OLD.promotion_id)),
                               v_op, v_old, v_new);
END;
/
SHOW ERRORS