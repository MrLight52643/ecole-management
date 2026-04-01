'use client';

import { useState, useTransition, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getEntityList, deleteEntity, getEntityDetail } from '@/lib/actions/operateur-donnees';
import {
  GraduationCap,
  UserCheck,
  Users,
  FolderOpen,
  FileText,
  Trash2,
  Search,
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type EntityType = 'eleves' | 'professeurs' | 'classes' | 'inscriptions' | 'presences' | 'parent_eleves';

const ENTITIES: { key: EntityType; label: string; icon: typeof Users }[] = [
  { key: 'eleves', label: 'Eleves', icon: GraduationCap },
  { key: 'parent_eleves', label: 'Parents-Eleves', icon: UserCheck },
  { key: 'professeurs', label: 'Professeurs', icon: Users },
  { key: 'classes', label: 'Classes', icon: FolderOpen },
  { key: 'inscriptions', label: 'Inscriptions', icon: FileText },
];

export function DonneesManager({
  counts,
  token,
}: {
  counts: Record<string, number>;
  token: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedEntity, setSelectedEntity] = useState<EntityType | null>(null);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [detailRow, setDetailRow] = useState<Record<string, unknown> | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const loadData = (entity: EntityType, p: number, s?: string) => {
    startTransition(async () => {
      const result = await getEntityList(entity, p, 50, s);
      setRows(result.rows as Record<string, unknown>[]);
      setTotal(result.total);
    });
  };

  useEffect(() => {
    if (selectedEntity) {
      loadData(selectedEntity, page, search);
    }
  }, [selectedEntity, page]);

  const handleSearch = () => {
    if (selectedEntity) {
      setPage(1);
      loadData(selectedEntity, 1, search);
    }
  };

  const handleDelete = (id: string) => {
    if (!selectedEntity || !confirm('Supprimer definitivement cette ligne ?')) return;
    startTransition(async () => {
      await deleteEntity(selectedEntity, id);
      loadData(selectedEntity, page, search);
      router.refresh();
    });
  };

  const handleDetail = (id: string) => {
    if (!selectedEntity) return;
    setLoadingDetail(true);
    getEntityDetail(selectedEntity, id).then((data) => {
      setDetailRow(data as Record<string, unknown> | null);
      setLoadingDetail(false);
    });
  };

  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
  const totalPages = Math.ceil(total / 50);

  return (
    <div className="space-y-4">
      {/* Entity selector */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {ENTITIES.map((entity) => (
          <button
            key={entity.key}
            onClick={() => {
              setSelectedEntity(entity.key);
              setPage(1);
              setSearch('');
            }}
            className={cn(
              'flex items-center gap-3 p-3 rounded-lg border transition-colors',
              selectedEntity === entity.key
                ? 'bg-red-500/10 border-red-500/50 text-red-400'
                : 'bg-gray-900 border-gray-800 text-gray-400 hover:border-gray-700'
            )}
          >
            <entity.icon className="h-4 w-4 shrink-0" />
            <div className="text-left">
              <p className="text-sm font-medium">{entity.label}</p>
              <p className="text-xs text-gray-600">{counts[entity.key] || 0}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Data table */}
      {selectedEntity && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Input
              placeholder="Rechercher par nom/prenom..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="bg-gray-900 border-gray-700 text-gray-100 max-w-sm"
            />
            <Button onClick={handleSearch} variant="outline" className="border-gray-700">
              <Search className="h-4 w-4" />
            </Button>
          </div>

          <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-800">
                  {columns.map((col) => (
                    <th
                      key={col}
                      className="px-3 py-2 text-xs font-medium text-gray-500 uppercase text-left whitespace-nowrap"
                    >
                      {col}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i} className="border-b border-gray-800 last:border-0">
                    {columns.map((col) => (
                      <td
                        key={col}
                        className="px-3 py-2 text-sm text-gray-300 whitespace-nowrap max-w-[200px] truncate"
                      >
                        {row[col] === null
                          ? <span className="text-gray-600">null</span>
                          : typeof row[col] === 'boolean'
                          ? row[col] ? 'true' : 'false'
                          : String(row[col])}
                      </td>
                    ))}
                    <td className="px-3 py-2 flex items-center gap-1">
                      {selectedEntity === 'eleves' && (
                        <button
                          onClick={() => handleDetail(String(row.id))}
                          disabled={loadingDetail}
                          className="p-1 rounded hover:bg-gray-800 text-gray-500 hover:text-blue-400"
                          title="Voir tout"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(String(row.id))}
                        disabled={isPending}
                        className="p-1 rounded hover:bg-gray-800 text-gray-500 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={columns.length + 1} className="px-4 py-8 text-center text-gray-500 text-sm">
                      {isPending ? 'Chargement...' : 'Aucune donnee'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">
                {total} resultats — Page {page}/{totalPages}
              </span>
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                  className="border-gray-700"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                  className="border-gray-700"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
      {/* Detail modal */}
      {detailRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70" onClick={() => setDetailRow(null)}>
          <div
            className="bg-gray-900 border border-gray-700 rounded-lg max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-gray-800 sticky top-0 bg-gray-900">
              <h3 className="text-lg font-semibold text-gray-100">Details complets</h3>
              <button onClick={() => setDetailRow(null)} className="p-1 rounded hover:bg-gray-800 text-gray-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-4 space-y-2">
              {Object.entries(detailRow).map(([key, value]) => (
                <div key={key} className="flex gap-3 py-2 border-b border-gray-800 last:border-0">
                  <span className="text-xs font-medium text-gray-500 uppercase min-w-[140px] shrink-0">{key}</span>
                  <span className="text-sm text-gray-200 break-all">
                    {value === null
                      ? <span className="text-gray-600">null</span>
                      : typeof value === 'boolean'
                      ? value ? 'true' : 'false'
                      : String(value)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
