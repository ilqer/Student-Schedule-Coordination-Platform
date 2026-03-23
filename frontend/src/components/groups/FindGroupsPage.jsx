import { AppCard, TextInput } from '../ui';
import { useGroupWorkspace } from './context';

export function FindGroupsPage() {
  const {
    filters,
    updateFilter,
    categories,
    groups,
    selectedGroupId,
    setSelectedGroupId,
    handleJoin,
    handleLeave,
    SORT_OPTIONS,
    selectClassName,
  } = useGroupWorkspace();

  return (
    <AppCard className="max-w-none">
      <h2 className="text-xl font-semibold mb-4">Find Groups</h2>
      <div className="grid sm:grid-cols-3 gap-3 mb-4">
        <TextInput
          value={filters.query}
          onChange={(event) => updateFilter('query', event.target.value)}
          placeholder="Search name/category/description"
        />
        <select
          className={selectClassName}
          value={filters.category}
          onChange={(event) => updateFilter('category', event.target.value)}
        >
          <option value="">All Categories</option>
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
        <select
          className={selectClassName}
          value={filters.sortBy}
          onChange={(event) => updateFilter('sortBy', event.target.value)}
        >
          {SORT_OPTIONS.map((sort) => (
            <option key={sort.value} value={sort.value}>
              {sort.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-3 max-h-[32rem] overflow-y-auto pr-1">
        {groups.map((group) => (
          <div
            key={group.group_id}
            className={`rounded-lg border p-4 cursor-pointer transition-colors ${
              selectedGroupId === group.group_id
                ? 'border-[#0D6EFD] dark:border-[#3B82F6] bg-blue-50/40 dark:bg-blue-900/20'
                : 'border-[#CED4DA]/60 dark:border-[#333333]/60'
            }`}
            onClick={() => setSelectedGroupId(group.group_id)}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{group.name}</h3>
                <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">{group.category || 'Uncategorized'}</p>
              </div>
              <span className="text-xs px-2 py-1 rounded bg-[#F1F3F5] dark:bg-[#2C2C2C]">{group.member_count} members</span>
            </div>
            <p className="text-sm mt-2 text-[#495057] dark:text-[#B0B0B0]">{group.description || 'No description.'}</p>
            <div className="mt-3 flex gap-2">
              {!group.is_member && !group.has_pending_request ? (
                <button
                  type="button"
                  className="px-3 py-1.5 rounded-lg text-sm bg-[#0D6EFD] dark:bg-[#3B82F6] text-white"
                  onClick={(event) => {
                    event.stopPropagation();
                    handleJoin(group.group_id);
                  }}
                >
                  Send Join Request
                </button>
              ) : null}
              {group.has_pending_request ? (
                <span className="px-3 py-1.5 rounded-lg text-sm bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                  Pending Request
                </span>
              ) : null}
              {group.is_member ? (
                <button
                  type="button"
                  className="px-3 py-1.5 rounded-lg text-sm border border-[#CED4DA] dark:border-[#333333]"
                  onClick={(event) => {
                    event.stopPropagation();
                    handleLeave(group.group_id);
                  }}
                >
                  Leave Group
                </button>
              ) : null}
            </div>
          </div>
        ))}
        {groups.length === 0 ? <p className="text-sm text-[#6C757D]">No groups match filters.</p> : null}
      </div>
    </AppCard>
  );
}
