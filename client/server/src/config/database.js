// Prisma client accessor with automatic tenant isolation.
// - Workers/D1: src/index.js creates PrismaClient with PrismaD1 adapter and calls setPrisma().
// - Node/local: lazy-creates PrismaClient from env (postgres or sqlite url) on first use.
// Every query on a tenant-scoped model is filtered by the active tenant context
// (see ./tenantContext.js), so services remain tenant-safe by default.
import { PrismaClient } from '../generated/prisma/client.js'
import { getTenantContext } from './tenantContext.js'

// Only the Tenant registry itself is global; every other model is tenant-owned.
const GLOBAL_MODELS = new Set(['Tenant'])

const withTenantWhere = (args, tenantId) => ({
  ...(args || {}),
  where: { ...(args?.where || {}), tenantId },
})

const tenantWhereOnly = (args, tenantId) => ({
  where: { ...(args?.where || {}), tenantId },
})

const withTenantData = (args, tenantId) => {
  if (!args) return { data: { tenantId } }
  if (Array.isArray(args.data)) {
    return { ...args, data: args.data.map((row) => ({ ...(row || {}), tenantId })) }
  }
  return { ...args, data: { ...(args.data || {}), tenantId } }
}

const notFound = (model) => {
  const err = new Error(`No ${model || 'record'} found for this tenant`)
  err.code = 'P2025'
  return err
}

const scopedClient = (base) =>
  base.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const { tenantId } = getTenantContext()
          if (!model || GLOBAL_MODELS.has(model) || tenantId === null || tenantId === undefined) {
            return query(args)
          }

          switch (operation) {
            case 'findMany':
            case 'findFirst':
            case 'findFirstOrThrow':
            case 'count':
            case 'aggregate':
            case 'groupBy':
            case 'updateMany':
            case 'updateManyAndReturn':
            case 'deleteMany':
            case 'deleteManyAndReturn':
              return query(withTenantWhere(args, tenantId))

            // findUnique only accepts unique selectors; inject tenant by rewriting to findFirst.
            case 'findUnique':
              return base[lc(model)].findFirst(tenantWhereOnly(args, tenantId))
            case 'findUniqueOrThrow': {
              const row = await base[lc(model)].findFirst(tenantWhereOnly(args, tenantId))
              if (!row) throw notFound(model)
              return row
            }

            case 'create':
              return query(withTenantData(args, tenantId))
            case 'createMany':
            case 'createManyAndReturn':
              return query(withTenantData(args, tenantId))

            case 'update':
            case 'delete': {
              // update/delete require a unique where; verify tenant ownership first.
              const existing = await base[lc(model)].findFirst(tenantWhereOnly(args, tenantId))
              if (!existing) throw notFound(model)
              return query(args)
            }

            case 'upsert': {
              const existing = await base[lc(model)].findFirst(tenantWhereOnly(args, tenantId))
              if (existing) {
                const update = { ...(args?.update || {}) }
                delete update.tenantId
                return base[lc(model)].update({ where: args.where, data: update, select: args?.select, include: args?.include })
              }
              const create = { ...(args?.create || {}), tenantId }
              return base[lc(model)].create({ data: create, select: args?.select, include: args?.include })
            }

            default:
              return query(args)
          }
        },
      },
    },
  })

const lc = (model) => String(model || '').charAt(0).toLowerCase() + String(model || '').slice(1)

let _raw = null
let _prisma = null

export function setPrisma(client) {
  _raw = client || null
  _prisma = _raw ? scopedClient(_raw) : null
}

/** Unscoped client for platform-level operations (tenant registry). */
export function getRawPrisma() {
  if (!_raw) {
    _raw = new PrismaClient({ log: ['error', 'warn'] })
  }
  return _raw
}

export function getPrisma() {
  if (!_prisma) {
    _prisma = scopedClient(getRawPrisma())
  }
  return _prisma
}

// Back-compat named export via proxy (most services do `import { prisma } from ...`)
export const prisma = new Proxy(
  {},
  {
    get(_target, prop) {
      return getPrisma()[prop]
    },
  },
)
