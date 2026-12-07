-- Demo activity. Each block is one transaction with its own actor and reason.
-- Running this creates the sample audit history used by the provenance queries.

-- 1. A user rates a movie. The movie average updates as a cascade.
EXEC audit_pkg.set_actor('ayan@example.com', 'Rated after watching again');
INSERT INTO ratings (movie_id, user_id, rating_value) VALUES (4, 2, 9.5);
COMMIT;

-- 2. The same user changes an older rating.
EXEC audit_pkg.set_actor('ayan@example.com', 'Changed mind after a rewatch');
UPDATE ratings SET rating_value = 8.0 WHERE movie_id = 1 AND user_id = 2;
COMMIT;

-- 3. Admin corrects earnings. total_earning is derived by a trigger.
EXEC audit_pkg.set_actor('admin@cineverse.com', 'Corrected figure from studio report');
UPDATE movie_earnings SET box_office_earning = 820000000 WHERE movie_id = 3;
COMMIT;

-- 4. Admin upgrades a subscription.
EXEC audit_pkg.set_actor('admin@cineverse.com', 'User upgraded plan');
UPDATE user_subscriptions SET plan_name = 'Premium', end_date = DATE '2025-12-31'
WHERE subscription_id = 2;
COMMIT;

-- 5. Admin edits movie details.
EXEC audit_pkg.set_actor('admin@cineverse.com', 'Added subtitle information');
UPDATE movies SET subtitle = 'English subtitles available' WHERE movie_id = 1;
COMMIT;

-- 6. A user joins a community, then another leaves. Member count updates as a cascade.
EXEC audit_pkg.set_actor('tanvir@example.com', 'Joined the fan community');
INSERT INTO user_fan_communities (user_id, community_id) VALUES (4, 1);
COMMIT;

EXEC audit_pkg.set_actor('mim@example.com', 'Left the fan community');
DELETE FROM user_fan_communities WHERE user_id = 3 AND community_id = 1;
COMMIT;

-- 7. A user deletes a review.
EXEC audit_pkg.set_actor('sadia@example.com', 'Removed my own review');
DELETE FROM reviews WHERE review_id = 2;
COMMIT;

-- 8. A temporary user rates a movie, then the account is deleted.
--    Deleting the user removes the rating and the movie average goes back.
DECLARE
  v_uid NUMBER;
BEGIN
  audit_pkg.set_actor('admin@cineverse.com', 'Created temporary account');
  INSERT INTO users (name, email, password_hash)
  VALUES ('Temp User', 'temp@example.com', 'demo-hash')
  RETURNING user_id INTO v_uid;
  COMMIT;

  audit_pkg.set_actor('temp@example.com', 'Rated a movie');
  INSERT INTO ratings (movie_id, user_id, rating_value) VALUES (2, v_uid, 5.0);
  COMMIT;

  audit_pkg.set_actor('admin@cineverse.com', 'Account closed on request');
  DELETE FROM users WHERE user_id = v_uid;
  COMMIT;
END;
/

-- 9. A test movie with a rating is added, then removed.
--    This checks that deleting a whole movie works with the rating trigger.
DECLARE
  v_mid NUMBER;
BEGIN
  audit_pkg.set_actor('admin@cineverse.com', 'Added test title');
  INSERT INTO movies (title, director_id, production_house_id)
  VALUES ('Demo Movie', 3, 1)
  RETURNING movie_id INTO v_mid;
  INSERT INTO ratings (movie_id, user_id, rating_value) VALUES (v_mid, 2, 6.0);
  COMMIT;

  audit_pkg.set_actor('admin@cineverse.com', 'Removed test title');
  DELETE FROM movies WHERE movie_id = v_mid;
  COMMIT;
END;
/

EXEC audit_pkg.clear_actor;