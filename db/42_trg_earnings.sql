-- Derived value: total_earning is always stream + box office.
CREATE OR REPLACE TRIGGER trg_earnings_total
BEFORE INSERT OR UPDATE OF stream_earning, box_office_earning ON movie_earnings
FOR EACH ROW
BEGIN
  :NEW.total_earning := NVL(:NEW.stream_earning, 0) + NVL(:NEW.box_office_earning, 0);
END;
/
SHOW ERRORS

-- Audit trigger for earnings. It sees the final total, so the log shows the derivation.
CREATE OR REPLACE TRIGGER trg_audit_earnings
AFTER INSERT OR UPDATE OR DELETE ON movie_earnings
FOR EACH ROW
DECLARE
  v_old CLOB;
  v_new CLOB;
  v_op  VARCHAR2(6);
  v_id  NUMBER;
BEGIN
  IF INSERTING OR UPDATING THEN
    SELECT JSON_OBJECT('earning_id' VALUE :NEW.earning_id, 'movie_id' VALUE :NEW.movie_id,
             'budget' VALUE :NEW.budget, 'stream_earning' VALUE :NEW.stream_earning,
             'box_office_earning' VALUE :NEW.box_office_earning,
             'total_earning' VALUE :NEW.total_earning)
    INTO v_new FROM dual;
  END IF;
  IF UPDATING OR DELETING THEN
    SELECT JSON_OBJECT('earning_id' VALUE :OLD.earning_id, 'movie_id' VALUE :OLD.movie_id,
             'budget' VALUE :OLD.budget, 'stream_earning' VALUE :OLD.stream_earning,
             'box_office_earning' VALUE :OLD.box_office_earning,
             'total_earning' VALUE :OLD.total_earning)
    INTO v_old FROM dual;
  END IF;

  v_op := CASE WHEN INSERTING THEN 'INSERT' WHEN UPDATING THEN 'UPDATE' ELSE 'DELETE' END;
  v_id := audit_pkg.log_change('MOVIE_EARNINGS', TO_CHAR(NVL(:NEW.earning_id, :OLD.earning_id)),
                               v_op, v_old, v_new);
END;
/
SHOW ERRORS