
-- Logs every insert, update and delete on movies.
CREATE OR REPLACE TRIGGER trg_audit_movies
AFTER INSERT OR UPDATE OR DELETE ON movies
FOR EACH ROW
DECLARE
  v_old CLOB;
  v_new CLOB;
  v_op  VARCHAR2(6);
  v_id  NUMBER;
BEGIN
  IF INSERTING OR UPDATING THEN
    SELECT JSON_OBJECT(
             'movie_id' VALUE :NEW.movie_id,
             'title' VALUE :NEW.title,
             'director_id' VALUE :NEW.director_id,
             'production_house_id' VALUE :NEW.production_house_id,
             'release_date' VALUE :NEW.release_date,
             'duration_min' VALUE :NEW.duration_min,
             'language' VALUE :NEW.language,
             'description' VALUE :NEW.description,
             'subtitle' VALUE :NEW.subtitle,
             'image_url' VALUE :NEW.image_url,
             'avg_rating' VALUE :NEW.avg_rating,
             'rating_count' VALUE :NEW.rating_count
             RETURNING CLOB)
    INTO v_new
    FROM dual;
  END IF;

  IF UPDATING OR DELETING THEN
    SELECT JSON_OBJECT(
             'movie_id' VALUE :OLD.movie_id,
             'title' VALUE :OLD.title,
             'director_id' VALUE :OLD.director_id,
             'production_house_id' VALUE :OLD.production_house_id,
             'release_date' VALUE :OLD.release_date,
             'duration_min' VALUE :OLD.duration_min,
             'language' VALUE :OLD.language,
             'description' VALUE :OLD.description,
             'subtitle' VALUE :OLD.subtitle,
             'image_url' VALUE :OLD.image_url,
             'avg_rating' VALUE :OLD.avg_rating,
             'rating_count' VALUE :OLD.rating_count
             RETURNING CLOB)
    INTO v_old
    FROM dual;
  END IF;

  v_op := CASE
            WHEN INSERTING THEN 'INSERT'
            WHEN UPDATING THEN 'UPDATE'
            ELSE 'DELETE'
          END;

  v_id := audit_pkg.log_change(
            'MOVIES',
            TO_CHAR(NVL(:NEW.movie_id, :OLD.movie_id)),
            v_op,
            v_old,
            v_new
          );
END;
/
SHOW ERRORS
