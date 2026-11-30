-- Run only on an explicitly approved development/staging database first.
-- This migration creates no staff accounts, customer records or live connections.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='richer_runtime') THEN
    CREATE ROLE richer_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  ELSIF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='richer_runtime' AND (rolsuper OR rolbypassrls OR rolcanlogin OR rolcreatedb OR rolcreaterole)) THEN
    RAISE EXCEPTION 'Existing richer_runtime role has unsafe privileges';
  END IF;
END $$;

CREATE SCHEMA app;
REVOKE ALL ON SCHEMA app FROM PUBLIC;
GRANT USAGE ON SCHEMA app TO richer_runtime;

CREATE FUNCTION app.workspace_id() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.workspace_id',true),'')::uuid $$;
CREATE FUNCTION app.staff_id() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.staff_id',true),'')::uuid $$;
CREATE FUNCTION app.staff_role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.staff_role',true),'') $$;

CREATE TABLE app.workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE app.staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES app.workspaces(id),
  auth_issuer text NOT NULL, auth_subject text NOT NULL,
  display_name text NOT NULL CHECK (length(display_name) BETWEEN 1 AND 120),
  role text NOT NULL CHECK (role IN ('agent','manager')), active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(auth_issuer,auth_subject), UNIQUE(id,workspace_id)
);
CREATE TABLE app.channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES app.workspaces(id),
  kind text NOT NULL CHECK (kind IN ('gmail','whatsapp')),
  display_name text NOT NULL, enabled boolean NOT NULL DEFAULT false,
  external_account_ref text, created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(workspace_id,kind), UNIQUE(id,workspace_id)
);
CREATE TABLE app.contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES app.workspaces(id),
  display_name text NOT NULL, email text,
  phone_e164 text CHECK (phone_e164 IS NULL OR phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(id,workspace_id)
);
CREATE INDEX contacts_phone_lookup ON app.contacts(workspace_id,phone_e164);
CREATE INDEX contacts_email_lookup ON app.contacts(workspace_id,lower(email));
CREATE TABLE app.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES app.workspaces(id),
  contact_id uuid NOT NULL, channel_id uuid NOT NULL, subject text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','snoozed','resolved')),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal','high')),
  assignee_id uuid, version integer NOT NULL DEFAULT 1 CHECK (version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(id,workspace_id),
  FOREIGN KEY (contact_id,workspace_id) REFERENCES app.contacts(id,workspace_id),
  FOREIGN KEY (channel_id,workspace_id) REFERENCES app.channels(id,workspace_id),
  FOREIGN KEY (assignee_id,workspace_id) REFERENCES app.staff(id,workspace_id)
);
CREATE INDEX conversations_queue ON app.conversations(workspace_id,status,updated_at DESC,id DESC);
CREATE TABLE app.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES app.workspaces(id),
  conversation_id uuid NOT NULL, author_id uuid,
  kind text NOT NULL CHECK (kind IN ('incoming','outgoing','note')),
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 20000),
  delivery_status text NOT NULL CHECK (delivery_status IN ('received','draft','queued','sent','delivered','read','failed','internal')),
  idempotency_key uuid, external_message_id text, created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(id,workspace_id), UNIQUE(workspace_id,idempotency_key),
  FOREIGN KEY (conversation_id,workspace_id) REFERENCES app.conversations(id,workspace_id),
  FOREIGN KEY (author_id,workspace_id) REFERENCES app.staff(id,workspace_id),
  CHECK ((kind='note' AND delivery_status='internal' AND author_id IS NOT NULL) OR (kind<>'note' AND delivery_status<>'internal'))
);
CREATE INDEX messages_thread ON app.messages(workspace_id,conversation_id,created_at,id);
CREATE TABLE app.attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES app.workspaces(id),
  message_id uuid NOT NULL, object_key text NOT NULL, filename text NOT NULL,
  content_type text NOT NULL, size_bytes bigint NOT NULL CHECK (size_bytes>=0),
  scan_status text NOT NULL DEFAULT 'pending' CHECK (scan_status IN ('pending','clean','rejected')),
  FOREIGN KEY (message_id,workspace_id) REFERENCES app.messages(id,workspace_id)
);
CREATE TABLE app.response_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES app.workspaces(id),
  name text NOT NULL, shortcut text NOT NULL, body text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(workspace_id,shortcut)
);
CREATE TABLE app.macros (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES app.workspaces(id),
  name text NOT NULL, actions jsonb NOT NULL CHECK (jsonb_typeof(actions)='array'),
  enabled boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE app.automation_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES app.workspaces(id),
  name text NOT NULL, conditions jsonb NOT NULL CHECK (jsonb_typeof(conditions)='object'),
  actions jsonb NOT NULL CHECK (jsonb_typeof(actions)='array'), enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE app.webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES app.workspaces(id),
  provider text NOT NULL CHECK (provider IN ('gmail','whatsapp','glassix','chatwoot')),
  external_event_id text NOT NULL, payload_digest text NOT NULL,
  status text NOT NULL DEFAULT 'received' CHECK (status IN ('received','processed','failed')),
  received_at timestamptz NOT NULL DEFAULT now(), UNIQUE(workspace_id,provider,external_event_id)
);
CREATE TABLE app.outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES app.workspaces(id),
  message_id uuid NOT NULL, idempotency_key uuid NOT NULL, attempt_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending','sent','failed')),
  due_at timestamptz NOT NULL DEFAULT now(), last_error_code text,
  FOREIGN KEY (message_id,workspace_id) REFERENCES app.messages(id,workspace_id), UNIQUE(workspace_id,idempotency_key)
);
CREATE TABLE app.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES app.workspaces(id),
  actor_id uuid NOT NULL, action text NOT NULL, subject_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata)='object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (actor_id,workspace_id) REFERENCES app.staff(id,workspace_id)
);
CREATE INDEX audit_workspace_time ON app.audit_logs(workspace_id,created_at DESC,id DESC);
CREATE FUNCTION app.reject_audit_mutation() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
  RAISE EXCEPTION 'Audit entries are append-only' USING ERRCODE='55000';
END $$;
CREATE TRIGGER audit_no_mutation BEFORE UPDATE OR DELETE ON app.audit_logs FOR EACH ROW EXECUTE FUNCTION app.reject_audit_mutation();

ALTER TABLE app.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.staff ENABLE ROW LEVEL SECURITY;
CREATE POLICY workspace_read ON app.workspaces FOR SELECT TO richer_runtime USING (id=app.workspace_id());
CREATE POLICY staff_read ON app.staff FOR SELECT TO richer_runtime USING (
  (auth_issuer=nullif(current_setting('app.auth_issuer',true),'') AND auth_subject=nullif(current_setting('app.auth_subject',true),''))
  OR (workspace_id=app.workspace_id() AND app.staff_role() IN ('agent','manager'))
);
-- Staff bootstrap is performed by a separate migration/admin role. The runtime
-- role has no INSERT/UPDATE/DELETE permission on staff and cannot promote itself.
GRANT SELECT ON app.workspaces, app.staff TO richer_runtime;

DO $$ DECLARE table_name text; BEGIN
  FOREACH table_name IN ARRAY ARRAY['channels','contacts','conversations','messages','attachments','response_templates','macros','automation_rules','webhook_events','outbox','audit_logs'] LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY',table_name);
    EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY',table_name);
  END LOOP;
END $$;

CREATE POLICY contacts_read ON app.contacts FOR SELECT TO richer_runtime USING (workspace_id=app.workspace_id() AND app.staff_id() IS NOT NULL);
CREATE POLICY channels_read ON app.channels FOR SELECT TO richer_runtime USING (workspace_id=app.workspace_id() AND app.staff_id() IS NOT NULL);
CREATE POLICY conversation_read ON app.conversations FOR SELECT TO richer_runtime USING (workspace_id=app.workspace_id() AND app.staff_id() IS NOT NULL);
CREATE POLICY conversation_update ON app.conversations FOR UPDATE TO richer_runtime USING (workspace_id=app.workspace_id() AND app.staff_id() IS NOT NULL) WITH CHECK (workspace_id=app.workspace_id());
CREATE POLICY messages_read ON app.messages FOR SELECT TO richer_runtime USING (workspace_id=app.workspace_id() AND app.staff_id() IS NOT NULL);
CREATE POLICY internal_note_insert ON app.messages FOR INSERT TO richer_runtime WITH CHECK (
  workspace_id=app.workspace_id() AND author_id=app.staff_id() AND kind='note' AND delivery_status='internal'
);
CREATE POLICY audit_read ON app.audit_logs FOR SELECT TO richer_runtime USING (workspace_id=app.workspace_id() AND app.staff_role()='manager');
CREATE POLICY audit_append ON app.audit_logs FOR INSERT TO richer_runtime WITH CHECK (workspace_id=app.workspace_id() AND actor_id=app.staff_id());

GRANT SELECT ON app.channels,app.contacts,app.conversations,app.messages,app.audit_logs TO richer_runtime;
GRANT UPDATE (status,priority,assignee_id,version,updated_at) ON app.conversations TO richer_runtime;
GRANT INSERT ON app.messages,app.audit_logs TO richer_runtime;
-- No runtime permissions on webhook/outbox/attachment/template/rule tables yet.
-- Connectors, background workers and real delivery require a separate reviewed phase.
