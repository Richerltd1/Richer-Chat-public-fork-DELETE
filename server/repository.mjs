import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { AppError } from './errors.mjs';

export function createPool(config) {
  const pool=new pg.Pool({ connectionString: config.databaseUrl, max: 5, connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30_000, ssl: config.sslRequired ? { rejectUnauthorized: true } : false });
  pool.on('error',()=>process.stderr.write('Database pool error; private details withheld.\n'));
  return pool;
}
export class Repository {
  constructor(pool) { this.pool = pool; }
  async transaction(context, fn) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const settings = {
        'app.auth_issuer': context.issuer || '', 'app.auth_subject': context.subject || '',
        'app.workspace_id': context.workspaceId || '', 'app.staff_id': context.id || '', 'app.staff_role': context.role || '',
      };
      for (const [key, value] of Object.entries(settings)) await client.query('SELECT set_config($1, $2, true)', [key, value]);
      const result = await fn(client); await client.query('COMMIT'); return result;
    } catch (error) { try { await client.query('ROLLBACK'); } catch {} throw error; }
    finally { client.release(); }
  }
  async ready() {
    const client = await this.pool.connect();
    try {
      const { rows } = await client.query(`SELECT r.rolsuper, r.rolbypassrls,
        EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
          WHERE n.nspname='app' AND c.relkind='r' AND pg_has_role(r.oid,c.relowner,'MEMBER')) AS owns_app_tables,
        to_regclass('app.staff') IS NOT NULL AS schema_present
        FROM pg_roles r WHERE r.rolname=current_user`);
      const r = rows[0];
      return !!r && r.schema_present && !r.rolsuper && !r.rolbypassrls && !r.owns_app_tables;
    } finally { client.release(); }
  }
  async resolvePrincipal(identity) {
    return this.transaction(identity, async c => {
      const { rows } = await c.query(`SELECT id, workspace_id AS "workspaceId", display_name AS "displayName", role, active
        FROM app.staff WHERE auth_issuer=$1 AND auth_subject=$2`, [identity.issuer, identity.subject]);
      const staff = rows[0]; if (!staff?.active) throw new AppError(403, 'STAFF_ACCESS_DENIED');
      return { ...identity, id: staff.id, workspaceId: staff.workspaceId, displayName: staff.displayName, role: staff.role };
    });
  }
  async me(principal) {
    return { id: principal.id, workspaceId: principal.workspaceId, displayName: principal.displayName, role: principal.role };
  }
  async listStaff(p) {
    return this.transaction(p, async c => (await c.query(`SELECT id, display_name AS "displayName", role FROM app.staff WHERE active=true ORDER BY display_name`)).rows);
  }
  async listConversations(p, { status, limit, offset }) {
    return this.transaction(p, async c => {
      const where = status ? 'WHERE v.status=$1' : '';
      const args = status ? [status] : [];
      const total = Number((await c.query(`SELECT count(*) AS total FROM app.conversations v ${where}`, args)).rows[0].total);
      const items = (await c.query(`SELECT v.id, v.subject, v.status, v.priority, v.version, v.assignee_id AS "assigneeId",
        v.updated_at AS "updatedAt", v.contact_id AS "contactId", c.display_name AS "contactName", c.phone_e164 AS phone,
        h.kind AS channel FROM app.conversations v JOIN app.contacts c ON c.id=v.contact_id AND c.workspace_id=v.workspace_id
        JOIN app.channels h ON h.id=v.channel_id AND h.workspace_id=v.workspace_id ${where}
        ORDER BY v.updated_at DESC, v.id DESC LIMIT $${args.length+1} OFFSET $${args.length+2}`, [...args, limit, offset])).rows;
      return { items, total, limit, offset, hasMore: total > offset + items.length };
    });
  }
  async getContact(p, id) {
    return this.transaction(p, async c => {
      const contact = (await c.query(`SELECT id, display_name AS "displayName", email, phone_e164 AS phone FROM app.contacts WHERE id=$1`, [id])).rows[0];
      if (!contact) throw new AppError(404, 'NOT_FOUND'); return contact;
    });
  }
  async getConversation(p, id) {
    return this.transaction(p, async c => {
      const item = (await c.query(`SELECT id, contact_id AS "contactId", channel_id AS "channelId", subject, status, priority,
        version, assignee_id AS "assigneeId", updated_at AS "updatedAt" FROM app.conversations WHERE id=$1`, [id])).rows[0];
      if (!item) throw new AppError(404, 'NOT_FOUND');
      const count=Number((await c.query('SELECT count(*) AS total FROM app.messages WHERE conversation_id=$1',[id])).rows[0].total);
      item.messages = (await c.query(`SELECT id, kind, body, author_id AS "authorId", delivery_status AS "deliveryStatus", created_at AS "createdAt"
        FROM app.messages WHERE conversation_id=$1 ORDER BY created_at DESC, id DESC LIMIT 200`, [id])).rows.reverse();
      item.messagesPage={offset:Math.max(0,count-item.messages.length),limit:200,total:count,hasMore:false,hasOlder:count>200};
      return item;
    });
  }
  async changeConversation(p, id, input) {
    return this.transaction(p, async c => {
      const previous = (await c.query('SELECT * FROM app.conversations WHERE id=$1 FOR UPDATE', [id])).rows[0];
      if (!previous) throw new AppError(404, 'NOT_FOUND');
      if (previous.version !== input.version) throw new AppError(409, 'VERSION_CONFLICT');
      if (input.assigneeId) {
        const assignee = (await c.query('SELECT id FROM app.staff WHERE id=$1 AND active=true', [input.assigneeId])).rows[0];
        if (!assignee) throw new AppError(400, 'INVALID_ASSIGNEE');
      }
      const assignee = Object.hasOwn(input, 'assigneeId') ? input.assigneeId : previous.assignee_id;
      const item = (await c.query(`UPDATE app.conversations SET status=$2, priority=$3, assignee_id=$4, version=version+1, updated_at=now()
        WHERE id=$1 AND version=$5 RETURNING id, status, priority, assignee_id AS "assigneeId", version`,
        [id, input.status || previous.status, input.priority || previous.priority, assignee, input.version])).rows[0];
      if (!item) throw new AppError(409, 'VERSION_CONFLICT');
      await this.audit(c, p, 'conversation.updated', id, { previousVersion: previous.version, version: item.version });
      return item;
    });
  }
  async listMessages(p,id,{limit,offset}) {
    return this.transaction(p,async c=>{
      const conversation=(await c.query('SELECT id FROM app.conversations WHERE id=$1',[id])).rows[0];
      if(!conversation)throw new AppError(404,'NOT_FOUND');
      const total=Number((await c.query('SELECT count(*) AS total FROM app.messages WHERE conversation_id=$1',[id])).rows[0].total);
      const items=(await c.query(`SELECT id,kind,body,author_id AS "authorId",delivery_status AS "deliveryStatus",created_at AS "createdAt"
        FROM app.messages WHERE conversation_id=$1 ORDER BY created_at,id LIMIT $2 OFFSET $3`,[id,limit,offset])).rows;
      return {items,total,offset,limit,hasMore:total>offset+items.length};
    });
  }
  async addNote(p, id, { body, idempotencyKey }) {
    return this.transaction(p, async c => {
      const conversation = (await c.query('SELECT id FROM app.conversations WHERE id=$1 FOR UPDATE', [id])).rows[0];
      if (!conversation) throw new AppError(404, 'NOT_FOUND');
      const old = (await c.query(`SELECT id, conversation_id, author_id, body FROM app.messages WHERE idempotency_key=$1`, [idempotencyKey])).rows[0];
      if (old) {
        if (old.conversation_id !== id || old.author_id !== p.id || old.body !== body) throw new AppError(409, 'IDEMPOTENCY_CONFLICT');
        return { id: old.id, kind: 'note', deliveryStatus: 'internal', duplicate: true };
      }
      const messageId = randomUUID();
      await c.query(`INSERT INTO app.messages (id,workspace_id,conversation_id,author_id,kind,body,delivery_status,idempotency_key)
        VALUES ($1,$2,$3,$4,'note',$5,'internal',$6)`, [messageId, p.workspaceId, id, p.id, body, idempotencyKey]);
      await c.query('UPDATE app.conversations SET updated_at=now(), version=version+1 WHERE id=$1', [id]);
      await this.audit(c, p, 'note.created', id, { messageId });
      return { id: messageId, kind: 'note', deliveryStatus: 'internal', duplicate: false };
    });
  }
  async channels(p) {
    return this.transaction(p, async c => (await c.query(`SELECT id, kind, display_name AS "displayName", enabled FROM app.channels ORDER BY kind`)).rows);
  }
  async auditList(p) {
    return this.transaction(p, async c => (await c.query(`SELECT id, actor_id AS "actorId", action, subject_id AS "subjectId", metadata, created_at AS "createdAt"
      FROM app.audit_logs ORDER BY created_at DESC, id DESC LIMIT 100`)).rows);
  }
  async audit(c, p, action, subjectId, metadata) {
    await c.query(`INSERT INTO app.audit_logs (workspace_id,actor_id,action,subject_id,metadata) VALUES ($1,$2,$3,$4,$5::jsonb)`,
      [p.workspaceId, p.id, action, subjectId, JSON.stringify(metadata)]);
  }
  async close() { await this.pool.end(); }
}
