'use client';

import { useState, useTransition, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getEntityList, deleteEntity, getFilterOptions, getFilterDefs } from '@/lib/actions/operateur-donnees';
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
  Filter,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type EntityType = 'eleves' | 'professeurs' | 'classes' | 'inscriptions' | 'presences' | 'parent_eleves';

type FilterDef = { key: string; label: string; type: 'select' | 'boolean' };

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
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [filterDefs, setFilterDefs] = useState<FilterDef[]>([]);
  const [filterOptions, setFilterOptions] = useState<Record<string, { value: string; label: string }[]>>({});
  const [showFilters, setShowFilters] = useState(false);

  const loadData = (entity: EntityType, p: number, s?: string, f?: Record<string, string>) => {
    startTransition(async () => {
      const result = await getEntityList(entity, p, 50, s, f);
      setRows(result.rows as Record<string, unknown>[]);
      setTotal(result.total);
    });
  };

  const loadFilters = async (entity: EntityType) => {
    const [defs, options] = await Promise.all([
      getFilterDefs(entity),
      getFilterOptions(entity),
    ]);
    setFilterDefs(defs);
    setFilterOptions(options);
  };

  useEffect(() => {
    if (selectedEntity) {
      loadData(selectedEntity, page, search, filters);
    }
  }, [selectedEntity, page]);

  const handleSearch = () => {
    if (selectedEntity) {
      setPage(1);
      loadData(selectedEntity, 1, search, filters);
    }
  };

  const handleFilterChange = (key: string, value: string) => {
    const newFilters = { ...filters, [key]: value };
    if (value === '') delete newFilters[key];
    setFilters(newFilters);
    if (selectedEntity) {
      setPage(1);
      loadData(selectedEntity, 1, search, newFilters);
    }
  };

  const clearFilters = () => {
    setFilters({});
    if (selectedEntity) {
      setPage(1);
      loadData(selectedEntity, 1, search, {});
    }
  };

  const handleDelete = (id: string) => {
    if (!selectedEntity || !confirm('Supprimer definitivement cette ligne ?')) return;
    startTransition(async () => {
      await deleteEntity(selectedEntity, id);
      loadData(selectedEntity, page, search, filters);
      router.refresh();
    });
  };

  const activeFilterCount = Object.keys(filters).length;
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
              setFilters({});
              setShowFilters(false);
              loadFilters(entity.key);
            }}
            className={cn(
              'flex items-center gap-3 p-3 rounded-lg border transition-colors',
              selectedEntity === entity.key
                ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
            )}
          >
            <entity.icon className="h-4 w-4 shrink-0" />
            <div className="text-left">
              <p className="text-sm font-medium">{entity.label}</p>
              <p className="text-xs text-gray-400">{counts[entity.key] || 0}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Data table */}
      {selectedEntity && (
        <div className="space-y-3">
          {/* Search + Filter toggle */}
          <div className="flex items-center gap-2 flex-wrap">
            <Input
              placeholder="Rechercher par nom/prenom..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="max-w-sm"
            />
            <Button onClick={handleSearch} variant="outline">
              <Search className="h-4 w-4" />
            </Button>
            {filterDefs.length > 0 && (
              <Button
                onClick={() => setShowFilters(!showFilters)}
                variant="outline"
                className={cn(
                  'gap-2',
                  activeFilterCount > 0 && 'border-emerald-400 text-emerald-700 bg-emerald-50'
                )}
              >
                <Filter className="h-4 w-4" />
                Filtres
                {activeFilterCount > 0 && (
                  <span className="bg-emerald-600 text-white text-xs rounded-full px-1.5 py-0.5 min-w-[20px] text-center">
                    {activeFilterCount}
                  </span>
                )}
              </Button>
            )}
            {activeFilterCount > 0 && (
              <Button
                onClick={clearFilters}
                variant="ghost"
                size="sm"
                className="text-gray-500 hover:text-gray-700 gap-1"
              >
                <X className="h-3.5 w-3.5" />
                Effacer
              </Button>
            )}
          </div>

          {/* Filter selects */}
          {showFilters && filterDefs.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-3 bg-white border border-gray-200 rounded-lg shadow-sm">
              {filterDefs.map((def) => (
                <div key={def.key} className="space-y-1">
                  <label className="text-xs text-gray-500 font-medium">{def.label}</label>
                  <select
                    value={filters[def.key] || ''}
                    onChange={(e) => handleFilterChange(def.key, e.target.value)}
                    className="w-full bg-white border border-gray-300 text-gray-900 text-sm rounded-md px-2 py-1.5 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                  >
                    <option value="">Tous</option>
                    {(filterOptions[def.key] || []).map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}

          <div className="bg-white border border-gray-200 rounded-lg overflow-auto shadow-sm max-h-[60vh]">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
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
                  <tr key={i} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                    {columns.map((col) => (
                      <td
                        key={col}
                        className="px-3 py-2 text-sm text-gray-700 whitespace-nowrap max-w-[200px] truncate"
                      >
                        {row[col] === null
                          ? <span className="text-gray-400">null</span>
                          : typeof row[col] === 'boolean'
                          ? row[col] ? 'true' : 'false'
                          : String(row[col])}
                      </td>
                    ))}
                    <td className="px-3 py-2 flex items-center gap-1">
                      {selectedEntity === 'eleves' && (
                        <button
                          onClick={() => router.push(`/op/${token}/donnees/eleves/${String(row.id)}`)}
                          className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-blue-600"
                          title="Voir detail"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(String(row.id))}
                        disabled={isPending}
                        className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={columns.length + 1} className="px-4 py-8 text-center text-gray-400 text-sm">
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
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
