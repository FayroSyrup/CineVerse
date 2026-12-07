-- Central audit table. One row for every changed row in an audited table.
CREATE TABLE audit_log (
  audit_id            NUMBER GENERATED ALWAYS AS IDENTITY,
  table_name          VARCHAR2(50)  NOT NULL,   -- source table
  row_id              VARCHAR2(100) NOT NULL,   -- primary key of the changed row
  operation           VARCHAR2(6)   NOT NULL,   -- INSERT, UPDATE or DELETE
  changed_at          TIMESTAMP(6)  DEFAULT SYSTIMESTAMP NOT NULL,
  actor               VARCHAR2(255) NOT NULL,   -- app user, or DB:<login> for direct changes
  db_user             VARCHAR2(128) NOT NULL,   -- database login used
  reason              VARCHAR2(500),            -- why the change was made
  origin              VARCHAR2(7)   DEFAULT 'DIRECT' NOT NULL,  -- DIRECT or CASCADE
  caused_by_audit_id  NUMBER,                   -- the change that caused this cascade
  txn_id              VARCHAR2(64),             -- same value for all changes in one transaction
  changed_columns     VARCHAR2(1000),           -- columns that changed (updates only)
  old_values          CLOB,                     -- row before the change (JSON)
  new_values          CLOB,                     -- row after the change (JSON)
  CONSTRAINT pk_audit_log PRIMARY KEY (audit_id),
  CONSTRAINT ck_audit_op CHECK (operation IN ('INSERT','UPDATE','DELETE')),
  CONSTRAINT ck_audit_origin CHECK (origin IN ('DIRECT','CASCADE')),
  CONSTRAINT ck_audit_old_json CHECK (old_values IS JSON),
  CONSTRAINT ck_audit_new_json CHECK (new_values IS JSON),
  CONSTRAINT fk_audit_cause FOREIGN KEY (caused_by_audit_id) REFERENCES audit_log (audit_id)
);

CREATE INDEX ix_audit_row   ON audit_log (table_name, row_id);
CREATE INDEX ix_audit_actor ON audit_log (actor);
CREATE INDEX ix_audit_time  ON audit_log (changed_at);
CREATE INDEX ix_audit_txn   ON audit_log (txn_id);

-- The audit log is append only. Nobody can edit or delete history.
CREATE OR REPLACE TRIGGER trg_audit_log_readonly
BEFORE UPDATE OR DELETE ON audit_log
BEGIN
  RAISE_APPLICATION_ERROR(-20001, 'audit_log is append only');
END;
/
SHOW ERRORS