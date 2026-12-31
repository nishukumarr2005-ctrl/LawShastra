import { sendError, sendSuccess } from '../utils/response.js'
import { createTenant, deleteTenant, listTenants, updateTenant } from '../services/tenant.service.js'

export const listTenantsController = async (_req, res, next) => {
  try {
    const tenants = await listTenants()
    return sendSuccess(res, 'Tenants fetched', tenants)
  } catch (error) {
    return next(error)
  }
}

export const createTenantController = async (req, res) => {
  try {
    const tenant = await createTenant(req.body || {})
    return sendSuccess(res, 'Tenant created', tenant, 201)
  } catch (error) {
    return sendError(res, error.message || 'Could not create tenant', [], 400)
  }
}

export const updateTenantController = async (req, res) => {
  try {
    const tenant = await updateTenant(req.params.id, req.body || {})
    if (!tenant) return sendError(res, 'Tenant not found', [], 404)
    return sendSuccess(res, 'Tenant updated', tenant)
  } catch (error) {
    return sendError(res, error.message || 'Could not update tenant', [], 400)
  }
}

export const deleteTenantController = async (req, res) => {
  try {
    const removed = await deleteTenant(req.params.id)
    if (!removed) return sendError(res, 'Tenant not found', [], 404)
    return sendSuccess(res, 'Tenant deleted', { id: Number(req.params.id) })
  } catch (error) {
    return sendError(res, error.message || 'Could not delete tenant', [], 400)
  }
}

export const currentTenantController = async (req, res) => {
  const tenant = req.tenant
  return sendSuccess(res, 'Current tenant', {
    id: tenant?.id ?? 1,
    name: tenant?.name ?? 'LexQuora',
    slug: tenant?.slug ?? 'lexquora',
    domain: tenant?.domain ?? null,
    status: tenant?.status ?? 'ACTIVE',
  })
}
