-- Logs rating changes, then recalculates the movie's average rating (cascade).
-- It is a compound trigger: the average is recalculated AFTER the statement,
-- because a row trigger cannot read its own table (ORA-04091 mutating table).
CREATE OR REPLACE TRIGGER trg_audit_ratings
FOR INSERT OR UPDATE OR DELETE ON ratings
COMPOUND TRIGGER

  TYPE t_map IS TABLE OF NUMBER INDEX BY PLS_INTEGER;
  g_cause    t_map;   -- movie_id -> audit id of the rating change that touched it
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
      SELECT JSON_OBJECT('rating_id' VALUE :NEW.rating_id, 'movie_id' VALUE :NEW.movie_id,
               'user_id' VALUE :NEW.user_id, 'rating_value' VALUE :NEW.rating_value,
               'rating_date' VALUE :NEW.rating_date)
      INTO v_new FROM dual;
    END IF;
    IF UPDATING OR DELETING THEN
      SELECT JSON_OBJECT('rating_id' VALUE :OLD.rating_id, 'movie_id' VALUE :OLD.movie_id,
               'user_id' VALUE :OLD.user_id, 'rating_value' VALUE :OLD.rating_value,
               'rating_date' VALUE :OLD.rating_date)
      INTO v_old FROM dual;
    END IF;

    v_op := CASE WHEN INSERTING THEN 'INSERT' WHEN UPDATING THEN 'UPDATE' ELSE 'DELETE' END;
    v_id := audit_pkg.log_change('RATINGS', TO_CHAR(NVL(:NEW.rating_id, :OLD.rating_id)),
                                 v_op, v_old, v_new);

    -- remember which movies need a new average, and which change caused it
    IF v_id IS NOT NULL THEN
      g_cause(NVL(:NEW.movie_id, :OLD.movie_id)) := v_id;
      IF UPDATING AND :OLD.movie_id <> :NEW.movie_id THEN
        g_cause(:OLD.movie_id) := v_id;
      END IF;
    END IF;
  END AFTER EACH ROW;

  AFTER STATEMENT IS
    v_mid PLS_INTEGER;
    v_avg NUMBER;
    v_cnt NUMBER;
  BEGIN
    v_mid := g_cause.FIRST;
    WHILE v_mid IS NOT NULL LOOP
      BEGIN
        SELECT NVL(ROUND(AVG(rating_value), 1), 0), COUNT(*)
        INTO v_avg, v_cnt
        FROM ratings WHERE movie_id = v_mid;

        audit_pkg.set_cause(g_cause(v_mid));   -- the movie update is logged as a cascade
        UPDATE movies
        SET avg_rating = v_avg, rating_count = v_cnt
        WHERE movie_id = v_mid
          AND (avg_rating <> v_avg OR rating_count <> v_cnt);
        audit_pkg.clear_cause;
      EXCEPTION
        WHEN e_mutating THEN
          -- The whole movie is being deleted, so there is nothing to update.
          audit_pkg.clear_cause;
        WHEN OTHERS THEN
          audit_pkg.clear_cause;
          RAISE;
      END;
      v_mid := g_cause.NEXT(v_mid);
    END LOOP;
    g_cause.DELETE;
  END AFTER STATEMENT;

END trg_audit_ratings;
/
SHOW ERRORS