-- Builds the whole database from zero.
-- Run it from inside the db folder (see scripts/reset-db.sh).
SET DEFINE OFF
SET SQLBLANKLINES ON
SET ECHO ON
SET FEEDBACK ON

-- 1. Drop old objects
@@00_drop_all.sql

-- 2. Tables
@@10_core_tables.sql
@@11_movie_tables.sql
@@12_user_tables.sql
@@13_movie_extra_tables.sql

-- 3. Sample data (loaded before the triggers, so the audit log starts empty)
@@20_seed_basic.sql
@@21_seed_activity.sql

-- 4. Audit table and package
@@30_audit_log.sql
@@31_audit_package.sql

-- 5. Triggers
@@40_trg_movies.sql
@@41_trg_ratings.sql
@@42_trg_earnings.sql
@@43_trg_user_data.sql
@@44_trg_misc.sql
@@45_trg_communities.sql

-- 6. Demo activity (creates the sample audit history)
@@50_demo_activity.sql