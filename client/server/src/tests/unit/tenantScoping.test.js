import { setPrisma, getPrisma } from '../../config/database.js'
import { runWithTenant } from '../../config/tenantContext.js'

/**
 * Verify the tenant-scoping extension using a lightweight mock base client so
 * this always runs (even without a D1/Postgres driver adapter).
 */
function makeMockBase() {
  const calls = []
  const record = { id: 1, tenantId: 1, logoUrl: '' }
  let handler

  const delegate = {
    findFirst: async (args) => {
      calls.push({ op: 'delegate.findFirst', args })
      return record
    },
    create: async (args) => {
      calls.push({ op: 'delegate.create', args })
      return { ...record, ...args.data }
    },
    update: async (args) => {
      calls.push({ op: 'delegate.update', args })
      return { ...record, ...args.data }
    },
    delete: async (args) => {
      calls.push({ op: 'delegate.delete', args })
      return record
    },
  }

  const makeExtendedDelegate = (model) =>
    Object.fromEntries(
      ['findFirst', 'findMany', 'findUnique', 'create', 'update', 'delete', 'upsert'].map((op) => [
        op,
        (args) =>
          handler({
            model,
            operation: op,
            args,
            query: (a) => delegate[op] ? delegate[op](a) : delegate.findFirst(a),
          }),
      ]),
    )

  return {
    siteSetting: delegate,
    tenant: delegate,
    $extends(extension) {
      handler = extension.query.$allModels.$allOperations
      return { siteSetting: makeExtendedDelegate('SiteSetting'), tenant: makeExtendedDelegate('Tenant') }
    },
    calls,
  }
}

describe('Prisma tenant scoping extension', () => {
  let base

  beforeEach(() => {
    base = makeMockBase()
    setPrisma(base)
  })

  afterAll(() => {
    setPrisma(null)
  })

  it('injects tenantId into reads and creates', async () => {
    await runWithTenant({ tenantId: 7 }, async () => {
      const db = getPrisma()
      await db.siteSetting.findMany({ where: { id: 1 } })
      await db.siteSetting.create({ data: { siteName: 'Seven' } })
    })

    expect(base.calls[0]).toEqual({ op: 'delegate.findFirst', args: { where: { id: 1, tenantId: 7 } } })
    expect(base.calls[1]).toEqual({ op: 'delegate.create', args: { data: { siteName: 'Seven', tenantId: 7 } } })
  })

  it('verifies tenant ownership on update without leaking update args into findFirst', async () => {
    await runWithTenant({ tenantId: 2 }, async () => {
      const db = getPrisma()
      await db.siteSetting.update({ where: { id: 1 }, data: { logoUrl: '/public/assets/x' } })
    })

    expect(base.calls).toHaveLength(2)
    expect(base.calls[0]).toEqual({
      op: 'delegate.findFirst',
      args: { where: { id: 1, tenantId: 2 } },
    })
    expect(base.calls[1]).toEqual({
      op: 'delegate.update',
      args: { where: { id: 1 }, data: { logoUrl: '/public/assets/x' } },
    })
  })

  it('never scopes the global Tenant model', async () => {
    await runWithTenant({ tenantId: 3 }, async () => {
      await getPrisma().tenant.findFirst({ where: { slug: 'lexquora' } })
    })
    expect(base.calls[0]).toEqual({ op: 'delegate.findFirst', args: { where: { slug: 'lexquora' } } })
  })
})
