
-- Users. The password is never logged, only a short fingerprint of its hash,
-- so a password change is still visible without leaking anything.
CREATE OR REPLACE TRIGGER trg_audit_users
AFTER INSERT OR UPDATE OR DELETE ON users
FOR EACH ROW
DECLARE
  v_old CLOB;
  v_new CLOB;
  v_op  VARCHAR2(6);
  v_id  NUMBER;
BEGIN
  IF INSERTING OR UPDATING THEN
    SELECT JSON_OBJECT('user_id' VALUE :NEW.user_id, 'name' VALUE :NEW.name,
             'email' VALUE :NEW.email, 'gender' VALUE :NEW.gender,
             'role' VALUE :NEW.role, 'join_date' VALUE :NEW.join_date,
             'image_url' VALUE :NEW.image_url,
             'password_fingerprint' VALUE
               LOWER(SUBSTR(RAWTOHEX(STANDARD_HASH(:NEW.password_hash, 'SHA256')), 1, 12)))
    INTO v_new FROM dual;
  END IF;

  IF UPDATING OR DELETING THEN
    SELECT JSON_OBJECT('user_id' VALUE :OLD.user_id, 'name' VALUE :OLD.name,
             'email' VALUE :OLD.email, 'gender' VALUE :OLD.gender,
             'role' VALUE :OLD.role, 'join_date' VALUE :OLD.join_date,
             'image_url' VALUE :OLD.image_url,
             'password_fingerprint' VALUE
               LOWER(SUBSTR(RAWTOHEX(STANDARD_HASH(:OLD.password_hash, 'SHA256')), 1, 12)))
    INTO v_old FROM dual;
  END IF;

  v_op := CASE WHEN INSERTING THEN 'INSERT' WHEN UPDATING THEN 'UPDATE' ELSE 'DELETE' END;
  v_id := audit_pkg.log_change('USERS', TO_CHAR(NVL(:NEW.user_id, :OLD.user_id)),
                               v_op, v_old, v_new);
END;
/
SHOW ERRORS

-- Delete a user's ratings before deleting the user.
-- This allows the ratings trigger to audit each deletion
-- and recalculate the affected movie's average and count.
CREATE OR REPLACE TRIGGER trg_cleanup_user_ratings
BEFORE DELETE ON users
FOR EACH ROW
BEGIN
  DELETE FROM ratings
  WHERE user_id = :OLD.user_id;
END;
/
SHOW ERRORS

-- Reviews. Only the first 500 characters of the text are logged.
CREATE OR REPLACE TRIGGER trg_audit_reviews
AFTER INSERT OR UPDATE OR DELETE ON reviews
FOR EACH ROW
DECLARE
  v_old CLOB;
  v_new CLOB;
  v_op  VARCHAR2(6);
  v_id  NUMBER;
  v_txt VARCHAR2(500);
BEGIN
  IF INSERTING OR UPDATING THEN
    v_txt := DBMS_LOB.SUBSTR(:NEW.review_text, 500, 1);

    SELECT JSON_OBJECT('review_id' VALUE :NEW.review_id, 'movie_id' VALUE :NEW.movie_id,
             'user_id' VALUE :NEW.user_id, 'review_text' VALUE v_txt,
             'likes' VALUE :NEW.likes, 'review_date' VALUE :NEW.review_date)
    INTO v_new FROM dual;
  END IF;

  IF UPDATING OR DELETING THEN
    v_txt := DBMS_LOB.SUBSTR(:OLD.review_text, 500, 1);

    SELECT JSON_OBJECT('review_id' VALUE :OLD.review_id, 'movie_id' VALUE :OLD.movie_id,
             'user_id' VALUE :OLD.user_id, 'review_text' VALUE v_txt,
             'likes' VALUE :OLD.likes, 'review_date' VALUE :OLD.review_date)
    INTO v_old FROM dual;
  END IF;

  v_op := CASE WHEN INSERTING THEN 'INSERT' WHEN UPDATING THEN 'UPDATE' ELSE 'DELETE' END;
  v_id := audit_pkg.log_change('REVIEWS', TO_CHAR(NVL(:NEW.review_id, :OLD.review_id)),
                               v_op, v_old, v_new);
END;
/
SHOW ERRORS

-- Subscriptions.
CREATE OR REPLACE TRIGGER trg_audit_subscriptions
AFTER INSERT OR UPDATE OR DELETE ON user_subscriptions
FOR EACH ROW
DECLARE
  v_old CLOB;
  v_new CLOB;
  v_op  VARCHAR2(6);
  v_id  NUMBER;
BEGIN
  IF INSERTING OR UPDATING THEN
    SELECT JSON_OBJECT('subscription_id' VALUE :NEW.subscription_id,
             'user_id' VALUE :NEW.user_id, 'platform_id' VALUE :NEW.platform_id,
             'plan_name' VALUE :NEW.plan_name, 'start_date' VALUE :NEW.start_date,
             'end_date' VALUE :NEW.end_date)
    INTO v_new FROM dual;
  END IF;

  IF UPDATING OR DELETING THEN
    SELECT JSON_OBJECT('subscription_id' VALUE :OLD.subscription_id,
             'user_id' VALUE :OLD.user_id, 'platform_id' VALUE :OLD.platform_id,
             'plan_name' VALUE :OLD.plan_name, 'start_date' VALUE :OLD.start_date,
             'end_date' VALUE :OLD.end_date)
    INTO v_old FROM dual;
  END IF;

  v_op := CASE WHEN INSERTING THEN 'INSERT' WHEN UPDATING THEN 'UPDATE' ELSE 'DELETE' END;
  v_id := audit_pkg.log_change('USER_SUBSCRIPTIONS',
                               TO_CHAR(NVL(:NEW.subscription_id, :OLD.subscription_id)),
                               v_op, v_old, v_new);
END;
/
SHOW ERRORS
