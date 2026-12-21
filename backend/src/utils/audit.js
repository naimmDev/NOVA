/**
 * Records an administrative or security event in the audit log (`bitacora`).
 * Accepts either the global Prisma client or a transaction client `tx`.
 */
async function logAction(db, { userId, action, tableName, recordId = null, description = null }) {
  return db.auditLog.create({
    data: {
      userId,
      action,
      tableName,
      recordId,
      description,
    },
  });
}

module.exports = { logAction };
