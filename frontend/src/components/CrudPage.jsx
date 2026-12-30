import { useEffect, useState } from 'react';
import ConfirmModal from './ConfirmModal';
import EmptyState from './EmptyState';
import EntityFormModal from './EntityFormModal';
import Icon from './Icon';
import PageHeader from './PageHeader';
import SearchBox from './SearchBox';
import { useToast } from './ToastProvider';
import { useAsyncData } from '../hooks/useAsyncData';
import { normalizeText } from '../utils/formatters';

const PAGE_SIZE = 15;

export default function CrudPage({
  title,
  description,
  singular,
  createLabel,
  createdText,
  deletedText = 'Registro eliminado',
  load,
    serverPaging = false,
  columns,
  tabs,
  searchText,
  canCreate = true,
  canEdit = true,
  getFields,
  defaults,
  getInitialValues = (row) => row,
  onSave,
  canDelete,
  onDelete,
  describeRow = (row) => row.title ?? row.name ?? row.firstName ?? `#${row.id}`,
  renderActions,
}) {
  const showToast = useToast();
  const [tabIndex, setTabIndex] = useState(0);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(undefined);
  const [deleting, setDeleting] = useState(null);
  const { data, loading, error, reload } = useAsyncData(
    () => (serverPaging ? load({ page, limit: PAGE_SIZE, search: query.trim(), tab: tabs?.[tabIndex] }) : load()),
    serverPaging ? [page, query, tabIndex] : [],
  );
  
  useEffect(() => {
    if (error && data) showToast(error);
  }, [error, data, showToast]);

  const text = normalizeText(query);
  const rows = serverPaging
    ? data?.rows ?? []
    : (data ?? []).filter(
      (row) => (!tabs || tabs[tabIndex].matches(row)) && (!text || normalizeText(searchText(row)).includes(text)),
    );
  const total = serverPaging ? data?.total ?? 0 : rows.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = serverPaging ? rows : rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const hasActions = canEdit || Boolean(onDelete) || Boolean(renderActions);

  const run = async (action, successText) => {
    try {
      const result = await action();
      if (result?.error) {
        showToast(result.error);
      } else {
        if (successText) showToast(successText);
        reload();
      }
      return result;
    } catch {
      showToast('No se pudo completar la acción. Intenta de nuevo.');
      return { error: 'Error inesperado' };
    }
  };

  const handleSubmit = async (values) => {
    const result = await onSave(values, editing);
    if (result?.error) return result;
    const wasNew = editing === null;
    setEditing(undefined);
    showToast(wasNew ? createdText : 'Cambios guardados');
    reload();
    return result;
  };

  const handleDelete = () => {
    const target = deleting;
    setDeleting(null);
    run(() => onDelete(target), deletedText);
  };

  const selectTab = (index) => {
    setTabIndex(index);
    setPage(1);
  };

  const handleSearch = (value) => {
    setQuery(value);
    setPage(1);
  };

  const renderBody = () => {
    if (error && !data) return <div className="alert composer-alert" role="alert">{error}</div>;
    if (loading && !data) return <EmptyState title="Cargando…" />;
    if (!rows.length) {
      return (
        <EmptyState title={text ? 'Sin resultados' : `Aún no hay ${title.toLowerCase()}`}>
  {text ? 'Prueba con otra búsqueda.' : canCreate ? `Crea el primero con el botón «${createLabel}».` : null}
        </EmptyState>
      );
    }
    return (
      <div className="tbl-wrap">
        <table>
          <caption style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>{title}</caption>
          <thead>
            <tr>
              {columns.map((column) => <th key={column.label} scope="col">{column.label}</th>)}
              {hasActions && <th scope="col" className="r">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.id}>
                {columns.map((column) => <td key={column.label} data-label={column.label}>{column.render(row, { run })}</td>)}
                {hasActions && (
                  <td className="r">
                    {renderActions?.(row)}
                    {canEdit && (
                      <button type="button" className="icon-btn" title="Editar" aria-label={`Editar ${describeRow(row)}`}
                        onClick={() => setEditing(row)}>
                        <Icon name="edit" />
                      </button>
                    )}
                    {onDelete && (!canDelete || canDelete(row)) && (
                      <button type="button" className="icon-btn danger" title="Eliminar" aria-label={`Eliminar ${describeRow(row)}`}
                        onClick={() => setDeleting(row)}>
                        <Icon name="trash" />
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <>
      <PageHeader
        title={title}
        description={description}
        action={canCreate && (
          <button type="button" className="btn primary" onClick={() => setEditing(null)}>
            <Icon name="plus" /> {createLabel}
          </button>
        )}
      />
      <div className="card">
        <div className="toolbar">
          {tabs ? (
            <div className="tabs">
              {tabs.map((tab, index) => (
                <button key={tab.label} type="button" className={index === tabIndex ? 'on' : ''}
                  aria-pressed={index === tabIndex} onClick={() => selectTab(index)}>
                  {tab.label}
                </button>
              ))}
            </div>
          ) : <span />}
          <SearchBox value={query} onChange={handleSearch} placeholder={`Buscar en ${title.toLowerCase()}`} />
        </div>
        {renderBody()}
        <div className={`foot${pageCount > 1 ? ' with-pager' : ''}`}>
          <span>{total} {total === 1 ? 'registro' : 'registros'}</span>
          {pageCount > 1 && (
            <div className="pager">
              <button type="button" className="btn ghost sm" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Anterior</button>
              <span>Página {currentPage} de {pageCount}</span>
              <button type="button" className="btn ghost sm" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>Siguiente</button>
            </div>
          )}
        </div>
      </div>

      {editing !== undefined && (
        <EntityFormModal
          title={editing ? `Editar ${singular}` : createLabel}
          fields={getFields(editing === null, editing)}
          initialValues={editing ? getInitialValues(editing) : defaults}
          isNew={editing === null}
          submitLabel={editing ? 'Guardar cambios' : 'Crear'}
          onSubmit={handleSubmit}
          onClose={() => setEditing(undefined)}
        />
      )}
      {deleting && (
        <ConfirmModal title={`Eliminar ${singular}`} onConfirm={handleDelete} onClose={() => setDeleting(null)}>
          <p>¿Eliminar <strong>{describeRow(deleting)}</strong>? Esta acción no se puede deshacer.</p>
        </ConfirmModal>
      )}
    </>
  );
}