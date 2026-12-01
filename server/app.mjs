import Fastify from 'fastify';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { bearerToken } from './auth.mjs';
import { AppError } from './errors.mjs';
import { registerWeb } from './web.mjs';

const uuid = { type: 'string', format: 'uuid' };
const idParams = { type: 'object', required: ['id'], additionalProperties: false, properties: { id: uuid } };
const paging = {
  limit: { type: 'string', pattern: '^(?:[1-9][0-9]?|100)$', default: '50' },
  offset: { type: 'string', pattern: '^(?:0|[1-9][0-9]{0,5})$', default: '0' },
};
const pageQuery = { type: 'object', additionalProperties: false, properties: {
  status: { type: 'string', enum: ['open','snoozed','resolved'] }, ...paging,
} };
const messageQuery={type:'object',additionalProperties:false,properties:paging};

export async function buildApp({ config, repository = null, verifyToken = null }) {
  const app = Fastify({ logger: false, trustProxy: false, bodyLimit: 64 * 1024, requestTimeout: 15_000,
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false } } });
  await app.register(helmet, { contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } }, hsts: config.mode === 'production' ? undefined : false });
  await app.register(rateLimit, { global: true, max: 120, timeWindow: 60_000 });
  app.addHook('onSend', async (_req, reply, payload) => { reply.header('Cache-Control', 'no-store'); return payload; });
  app.setErrorHandler((error, _req, reply) => {
    if (error instanceof AppError) return reply.code(error.status).send({ error: error.code });
    if (error.validation || error.statusCode === 400) return reply.code(400).send({ error: 'INVALID_REQUEST' });
    if (error.statusCode === 413) return reply.code(413).send({ error: 'PAYLOAD_TOO_LARGE' });
    if (error.statusCode === 429) return reply.code(429).send({ error: 'RATE_LIMITED' });
    // Never return SQL, tokens, request bodies, stack traces or connection strings.
    return reply.code(503).send({ error: 'SERVICE_UNAVAILABLE' });
  });
  app.get('/health', async () => ({ service: 'richer-service-desk', status: 'running', liveDelivery: false }));
  app.get('/ready', async (_req, reply) => {
    let ready = false;
    if (config.configured && repository && verifyToken) { try { ready = await repository.ready(); } catch {} }
    return reply.code(ready ? 200 : 503).send({ status: ready ? 'ready' : 'setup-required', liveDelivery: false });
  });
  await registerWeb(app,{config,repository,verifyToken});
  app.register(async api => {
    api.addHook('onRequest', async req => {
      if (!config.configured || !repository || !verifyToken) throw new AppError(503, 'NOT_CONFIGURED');
      if (!(await repository.ready())) throw new AppError(503, 'UNSAFE_DATABASE_CONFIGURATION');
      const identity = await verifyToken(bearerToken(req.headers.authorization));
      req.principal = await repository.resolvePrincipal(identity);
      if (!['GET','HEAD'].includes(req.method) && req.headers.origin && req.headers.origin !== config.publicOrigin) throw new AppError(403, 'ORIGIN_DENIED');
    });
    api.get('/me', async req => repository.me(req.principal));
    api.get('/staff', async req => ({ items: await repository.listStaff(req.principal) }));
    api.get('/conversations', { schema: { querystring: pageQuery } }, async req => repository.listConversations(req.principal, {
      status: req.query.status, limit: Number(req.query.limit), offset: Number(req.query.offset),
    }));
    api.get('/conversations/:id', { schema: { params: idParams } }, async req => repository.getConversation(req.principal, req.params.id));
    api.get('/conversations/:id/messages',{schema:{params:idParams,querystring:messageQuery}},async req=>repository.listMessages(req.principal,req.params.id,{limit:Number(req.query.limit),offset:Number(req.query.offset)}));
    api.get('/contacts/:id', { schema: { params: idParams } }, async req => repository.getContact(req.principal, req.params.id));
    api.patch('/conversations/:id', { schema: { params: idParams, body: {
      type: 'object', required: ['version'], additionalProperties: false, minProperties: 2,
      properties: { version: { type: 'integer', minimum: 1 }, status: { type: 'string', enum: ['open','snoozed','resolved'] },
        priority: { type: 'string', enum: ['normal','high'] }, assigneeId: { anyOf: [uuid, { type: 'null' }] } },
    } } }, async req => repository.changeConversation(req.principal, req.params.id, req.body));
    api.post('/conversations/:id/notes', { schema: { params: idParams, body: {
      type: 'object', required: ['body','idempotencyKey'], additionalProperties: false,
      properties: { body: { type: 'string', minLength: 1, maxLength: 8000, pattern: '\\S' }, idempotencyKey: uuid },
    } } }, async (req, reply) => reply.code(201).send(await repository.addNote(req.principal, req.params.id, req.body)));
    api.register(async admin => {
      admin.addHook('onRequest', async req => { if (req.principal.role !== 'manager') throw new AppError(403, 'MANAGER_REQUIRED'); });
      admin.get('/channels', async req => ({ items: await repository.channels(req.principal), liveDelivery: false }));
      admin.get('/audit', async req => ({ items: await repository.auditList(req.principal) }));
    }, { prefix: '/admin' });
    // No public signup, real reply, webhook ingestion, connector activation or AI routes.
  }, { prefix: '/api' });
  await app.ready(); return app;
}
