
-- Typed views on top of audit_log.
-- They read like per table audit tables (old value, new value),
-- but all data still lives in the one central log.

CREATE OR REPLACE VIEW v_audit_movies AS
SELECT audit_id,
       TO_NUMBER(row_id) AS movie_id,
       operation, changed_at, actor, reason, origin, caused_by_audit_id, changed_columns,
       JSON_VALUE(old_values, '$.title') AS old_title,
       JSON_VALUE(new_values, '$.title') AS new_title,
       JSON_VALUE(old_values, '$.subtitle') AS old_subtitle,
       JSON_VALUE(new_values, '$.subtitle') AS new_subtitle,
       JSON_VALUE(old_values, '$.description' RETURNING CLOB) AS old_description,
       JSON_VALUE(new_values, '$.description' RETURNING CLOB) AS new_description,
       JSON_VALUE(old_values, '$.image_url') AS old_image_url,
       JSON_VALUE(new_values, '$.image_url') AS new_image_url,
       JSON_VALUE(old_values, '$.avg_rating' RETURNING NUMBER) AS old_avg_rating,
       JSON_VALUE(new_values, '$.avg_rating' RETURNING NUMBER) AS new_avg_rating,
       JSON_VALUE(old_values, '$.rating_count' RETURNING NUMBER) AS old_rating_count,
       JSON_VALUE(new_values, '$.rating_count' RETURNING NUMBER) AS new_rating_count
FROM audit_log
WHERE table_name = 'MOVIES';

CREATE OR REPLACE VIEW v_audit_ratings AS
SELECT audit_id,
       TO_NUMBER(row_id) AS rating_id,
       NVL(JSON_VALUE(new_values, '$.movie_id' RETURNING NUMBER),
           JSON_VALUE(old_values, '$.movie_id' RETURNING NUMBER)) AS movie_id,
       NVL(JSON_VALUE(new_values, '$.user_id' RETURNING NUMBER),
           JSON_VALUE(old_values, '$.user_id' RETURNING NUMBER)) AS user_id,
       operation, changed_at, actor, reason, origin, caused_by_audit_id,
       JSON_VALUE(old_values, '$.rating_value' RETURNING NUMBER) AS old_rating,
       JSON_VALUE(new_values, '$.rating_value' RETURNING NUMBER) AS new_rating
FROM audit_log
WHERE table_name = 'RATINGS';

CREATE OR REPLACE VIEW v_audit_earnings AS
SELECT audit_id,
       TO_NUMBER(row_id) AS earning_id,
       NVL(JSON_VALUE(new_values, '$.movie_id' RETURNING NUMBER),
           JSON_VALUE(old_values, '$.movie_id' RETURNING NUMBER)) AS movie_id,
       operation, changed_at, actor, reason, origin,
       JSON_VALUE(old_values, '$.box_office_earning' RETURNING NUMBER) AS old_box_office,
       JSON_VALUE(new_values, '$.box_office_earning' RETURNING NUMBER) AS new_box_office,
       JSON_VALUE(old_values, '$.total_earning' RETURNING NUMBER) AS old_total,
       JSON_VALUE(new_values, '$.total_earning' RETURNING NUMBER) AS new_total
FROM audit_log
WHERE table_name = 'MOVIE_EARNINGS';

CREATE OR REPLACE VIEW v_audit_subscriptions AS
SELECT audit_id,
       TO_NUMBER(row_id) AS subscription_id,
       NVL(JSON_VALUE(new_values, '$.user_id' RETURNING NUMBER),
           JSON_VALUE(old_values, '$.user_id' RETURNING NUMBER)) AS user_id,
       operation, changed_at, actor, reason, origin,
       JSON_VALUE(old_values, '$.plan_name') AS old_plan,
       JSON_VALUE(new_values, '$.plan_name') AS new_plan,
       SUBSTR(JSON_VALUE(old_values, '$.end_date'), 1, 10) AS old_end_date,
       SUBSTR(JSON_VALUE(new_values, '$.end_date'), 1, 10) AS new_end_date
FROM audit_log
WHERE table_name = 'USER_SUBSCRIPTIONS';

CREATE OR REPLACE VIEW v_audit_communities AS
SELECT audit_id,
       TO_NUMBER(row_id) AS community_id,
       operation, changed_at, actor, reason, origin, caused_by_audit_id,
       JSON_VALUE(old_values, '$.total_members' RETURNING NUMBER) AS old_members,
       JSON_VALUE(new_values, '$.total_members' RETURNING NUMBER) AS new_members
FROM audit_log
WHERE table_name = 'FAN_COMMUNITIES';
