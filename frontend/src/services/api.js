import { db, commit, logAction } from './mockDb';

const CONNECTION_ERROR = 'No se pudo conectar con el servidor. Intenta de nuevo.';

export async function request(path, { method = 'GET', body } = {}) {
  try {
    const response = await fetch(`/api/${path}`, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json().catch(() => ({}));
    return response.ok ? data : { error: data.error || CONNECTION_ERROR };
  } catch {
    return { error: CONNECTION_ERROR };
  }
}

// TEMPORARY (until B-08): copies the real catalog into mockDb so the screens that are
// still simulated use the same groups and subjects. Demo-only items are deactivated.
export async function loadCatalog(table) {
  const result = await request(`${table}?all=true`);
  if (result.error) throw new Error(result.error);

  const real = new Map(result.rows.map(({ teacherNames, studentCount, isInUse, ...item }) => [item.id, item]));
  const demoOnly = db[table].filter((item) => !real.has(item.id)).map((item) => ({ ...item, isActive: false }));
  const next = [...real.values(), ...demoOnly];
  if (JSON.stringify(next) !== JSON.stringify(db[table])) {
    db[table] = next;
    commit();
  }
  return result.rows;
}

// Sends a change to the backend and keeps the (still simulated) audit log up to date.
export async function mutate(actor, path, options, { action, table, description }) {
  const result = await request(path, options);
  if (result.error) return result;
  logAction(actor.id, action, table, description, result.id ?? null);
  commit();
  return { ok: true };
}