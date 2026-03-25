'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  getTableColumns,
  getTableData,
  updateCell,
  deleteRow,
  insertRow,
  exportTableData,
} from '@/lib/actions/operateur-db';
import {
  Database,
  Trash2,
  Plus,
  Download,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Filter,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type TableInfo = { table_name: string; row_count: string };
type ColumnInfo = { column_name: string; data_type: string; is_nullable: string; column_default: string | null };

export function DbBrowser({ tables }: { tables: TableInfo[] }) {
  const [isPending, startTransition] = useTransition();
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [columns, setColumns] = useState<ColumnInfo[]>([]);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [editingCell, setEditingCell] = useState<{ row: number; col: string } | null>(null);
  const [editValue, setEditValue] = useState('');
  const [showAddRow, setShowAddRow] = useState(false);
  const [newRowData, setNewRowData] = useState<Record<string, string>>({});
  const [filterCol, setFilterCol] = useState('');
  const [filterVal, setFilterVal] = useState('');

  const loadTable = (table: string, p: number = 1, filters?: Record<string, string>) => {
    startTransition(async () => {
      const [cols, data] = await Promise.all([
        getTableColumns(table),
        getTableData(table, p, 50, filters),
      ]);
      setColumns(cols);
      setRows(data.rows as Record<string, unknown>[]);
      setTotal(data.total);
      setSelectedTable(table);
      setPage(p);
    });
  };

  const handleCellClick = (rowIdx: number, col: string, currentValue: unknown) => {
    if (col === 'id') return; // Pas d'edition de l'ID
    setEditingCell({ row: rowIdx, col });
    setEditValue(currentValue === null ? '' : String(currentValue));
  };

  const handleCellSave = () => {
    if (!editingCell || !selectedTable) return;
    const row = rows[editingCell.row];
    const rowId = String(row.id);
    const val = editValue === '' ? null : editValue;

    startTransition(async () => {
      await updateCell(selectedTable, rowId, editingCell.col, val);
      setEditingCell(null);
      loadTable(selectedTable, page);
    });
  };

  const handleDeleteRow = (rowId: string) => {
    if (!selectedTable || !confirm('Supprimer cette ligne ?')) return;
    startTransition(async () => {
      await deleteRow(selectedTable, rowId);
      loadTable(selectedTable, page);
    });
  };

  const handleAddRow = () => {
    if (!selectedTable) return;
    startTransition(async () => {
      await insertRow(selectedTable, newRowData);
      setShowAddRow(false);
      setNewRowData({});
      loadTable(selectedTable, page);
    });
  };

  const handleExport = (format: 'csv' | 'json') => {
    if (!selectedTable) return;
    startTransition(async () => {
      const result = await exportTableData(selectedTable, format);
      if (result.success && result.data) {
        const blob = new Blob([result.data], {
          type: format === 'csv' ? 'text/csv' : 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${selectedTable}.${format}`;
        a.click();
        URL.revokeObjectURL(url);
      }
    });
  };

  const handleFilter = () => {
    if (!selectedTable || !filterCol) return;
    loadTable(selectedTable, 1, filterCol ? { [filterCol]: filterVal } : undefined);
  };

  const colNames = columns.map((c) => c.column_name);
  const totalPages = Math.ceil(total / 50);

  return (
    <div className="flex gap-4 h-[calc(100vh-12rem)]">
      {/* Tables list */}
      <div className="w-56 shrink-0 bg-gray-900 border border-gray-800 rounded-lg overflow-y-auto">
        <div className="p-3 border-b border-gray-800">
          <p className="text-xs font-medium text-gray-500 uppercase">Tables ({tables.length})</p>
        </div>
        <div className="p-1">
          {tables.map((t) => (
            <button
              key={t.table_name}
              onClick={() => {
                setFilterCol('');
                setFilterVal('');
                loadTable(t.table_name);
              }}
              className={cn(
                'w-full flex items-center justify-between px-3 py-2 rounded text-sm transition-colors',
                selectedTable === t.table_name
                  ? 'bg-red-500/10 text-red-400'
                  : 'text-gray-400 hover:bg-gray-800'
              )}
            >
              <span className="flex items-center gap-2 truncate">
                <Database className="h-3 w-3 shrink-0" />
                <span className="truncate">{t.table_name}</span>
              </span>
              <span className="text-xs text-gray-600 shrink-0 ml-2">{t.row_count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Table content */}
      <div className="flex-1 flex flex-col gap-3 min-w-0">
        {selectedTable ? (
          <>
            {/* Toolbar */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm text-gray-400 font-medium">{selectedTable}</span>
              <span className="text-xs text-gray-600">({total} lignes)</span>
              <div className="flex-1" />
              <div className="flex items-center gap-1">
                <select
                  value={filterCol}
                  onChange={(e) => setFilterCol(e.target.value)}
                  className="h-8 text-xs bg-gray-800 border border-gray-700 rounded text-gray-300 px-2"
                >
                  <option value="">Filtrer par...</option>
                  {colNames.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                {filterCol && (
                  <>
                    <Input
                      value={filterVal}
                      onChange={(e) => setFilterVal(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleFilter()}
                      placeholder="Valeur..."
                      className="h-8 text-xs bg-gray-800 border-gray-700 text-gray-100 w-32"
                    />
                    <Button onClick={handleFilter} variant="outline" size="sm" className="h-8 border-gray-700">
                      <Filter className="h-3 w-3" />
                    </Button>
                  </>
                )}
              </div>
              <Button
                onClick={() => setShowAddRow(!showAddRow)}
                variant="outline"
                size="sm"
                className="h-8 border-gray-700 text-gray-300"
              >
                <Plus className="h-3 w-3 mr-1" />
                Ajouter
              </Button>
              <Button
                onClick={() => handleExport('csv')}
                variant="outline"
                size="sm"
                className="h-8 border-gray-700 text-gray-300"
              >
                <Download className="h-3 w-3 mr-1" />
                CSV
              </Button>
              <Button
                onClick={() => handleExport('json')}
                variant="outline"
                size="sm"
                className="h-8 border-gray-700 text-gray-300"
              >
                <Download className="h-3 w-3 mr-1" />
                JSON
              </Button>
            </div>

            {/* Add row form */}
            {showAddRow && (
              <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 space-y-2">
                <p className="text-xs text-gray-500 font-medium">Nouvelle ligne</p>
                <div className="grid grid-cols-3 md:grid-cols-4 gap-2">
                  {columns
                    .filter((c) => !c.column_default?.includes('gen_random_uuid') && c.column_name !== 'id' && !c.column_default?.includes('now()'))
                    .map((col) => (
                      <div key={col.column_name}>
                        <label className="text-[10px] text-gray-600">{col.column_name} ({col.data_type})</label>
                        <Input
                          value={newRowData[col.column_name] || ''}
                          onChange={(e) =>
                            setNewRowData({ ...newRowData, [col.column_name]: e.target.value })
                          }
                          className="h-7 text-xs bg-gray-800 border-gray-700 text-gray-100"
                        />
                      </div>
                    ))}
                </div>
                <div className="flex gap-2">
                  <Button onClick={handleAddRow} disabled={isPending} size="sm" className="bg-green-600 hover:bg-green-700 h-7 text-xs">
                    Inserer
                  </Button>
                  <Button onClick={() => { setShowAddRow(false); setNewRowData({}); }} variant="outline" size="sm" className="h-7 text-xs border-gray-700">
                    Annuler
                  </Button>
                </div>
              </div>
            )}

            {/* Data table */}
            <div className="flex-1 bg-gray-900 border border-gray-800 rounded-lg overflow-auto">
              <table className="w-full">
                <thead className="sticky top-0 bg-gray-900 z-10">
                  <tr className="border-b border-gray-800">
                    {colNames.map((col) => (
                      <th
                        key={col}
                        className="px-2 py-2 text-[10px] font-medium text-gray-500 uppercase text-left whitespace-nowrap"
                      >
                        {col}
                      </th>
                    ))}
                    <th className="px-2 py-2 text-[10px] font-medium text-gray-500 uppercase w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, rowIdx) => (
                    <tr key={rowIdx} className="border-b border-gray-800/50 last:border-0 hover:bg-gray-800/30">
                      {colNames.map((col) => {
                        const isEditing = editingCell?.row === rowIdx && editingCell?.col === col;
                        return (
                          <td
                            key={col}
                            className="px-2 py-1.5 text-xs whitespace-nowrap max-w-[200px]"
                            onDoubleClick={() => handleCellClick(rowIdx, col, row[col])}
                          >
                            {isEditing ? (
                              <div className="flex items-center gap-1">
                                <Input
                                  value={editValue}
                                  onChange={(e) => setEditValue(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleCellSave();
                                    if (e.key === 'Escape') setEditingCell(null);
                                  }}
                                  autoFocus
                                  className="h-6 text-xs bg-gray-800 border-gray-600 text-gray-100 w-full"
                                />
                                <button onClick={handleCellSave} className="text-green-400 shrink-0">
                                  <Check className="h-3 w-3" />
                                </button>
                                <button onClick={() => setEditingCell(null)} className="text-gray-500 shrink-0">
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            ) : (
                              <span
                                className={cn(
                                  'truncate block',
                                  row[col] === null ? 'text-gray-600 italic' : 'text-gray-300',
                                  col !== 'id' && 'cursor-pointer hover:text-gray-100'
                                )}
                              >
                                {row[col] === null ? 'NULL' : String(row[col])}
                              </span>
                            )}
                          </td>
                        );
                      })}
                      <td className="px-2 py-1.5">
                        <button
                          onClick={() => handleDeleteRow(String(row.id))}
                          disabled={isPending}
                          className="p-0.5 rounded hover:bg-gray-800 text-gray-600 hover:text-red-400"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500">
                  Page {page}/{totalPages}
                </span>
                <div className="flex gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => loadTable(selectedTable, page - 1)}
                    className="h-7 border-gray-700"
                  >
                    <ChevronLeft className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => loadTable(selectedTable, page + 1)}
                    className="h-7 border-gray-700"
                  >
                    <ChevronRight className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-600">
            <p>Selectionner une table</p>
          </div>
        )}
      </div>
    </div>
  );
}
