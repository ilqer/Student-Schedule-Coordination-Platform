import { useState } from 'react';
import { Search, Filter, Users, LogOut, ChevronDown, Plus, Info, Clock, Calendar } from 'lucide-react';
import { useGroupWorkspace } from './context';

export function FindGroupsPage() {
  const {
    filters,
    updateFilter,
    groups,
    selectedGroupId,
    setSelectedGroupId,
    handleJoin,
    handleLeave,
    selectedGroup,
    isSelectedGroupAdmin,
    groupSettingsForm,
    updateGroupSettingsForm,
    handleUpdateGroupMetadata,
  } = useGroupWorkspace();

  const [showAdvanced, setShowAdvanced] = useState(false);

  const selectClassName =
    'w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-[#333333] dark:bg-[#2C2C2C] dark:text-white transition-all cursor-pointer shadow-sm';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Find Groups</h1>
        <p className="text-gray-500 dark:text-gray-400">
          Discover and join existing student groups across the Bilkent campus.
        </p>
      </div>

      <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl border border-gray-200 dark:border-[#333333] p-6 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by Name..."
              value={filters.name}
              onChange={(event) => updateFilter('name', event.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
            />
          </div>
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by Category..."
              value={filters.categoryQuery}
              onChange={(event) => updateFilter('categoryQuery', event.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
            />
          </div>
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by Description..."
              value={filters.description}
              onChange={(event) => updateFilter('description', event.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="relative w-full md:w-56">
            <select
              className={selectClassName}
              value={filters.sortBy}
              onChange={(event) => updateFilter('sortBy', event.target.value)}
            >
              <option value="name_asc">Name (A-Z)</option>
              <option value="name_desc">Name (Z-A)</option>
              <option value="member_count_desc">Popularity</option>
              <option value="recent_activity_desc">Recent Activity</option>
            </select>
            <ChevronDown size={14} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>

          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold border-2 transition-all ${
              showAdvanced 
                ? 'bg-blue-50 border-blue-200 text-blue-600 dark:bg-blue-900/20 dark:border-blue-800' 
                : 'border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-[#333333] dark:text-gray-400 dark:hover:bg-[#2C2C2C]'
            }`}
          >
            <Filter size={18} />
            Advanced Filters
          </button>
        </div>

        {showAdvanced && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pt-6 mt-6 border-t border-gray-100 dark:border-[#333333] animate-in fade-in slide-in-from-top-4 duration-300">
            <div>
              <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">Min Members</label>
              <input
                type="number"
                min="1"
                placeholder="0"
                value={filters.minMembers}
                onChange={(event) => updateFilter('minMembers', event.target.value)}
                className="w-full px-4 py-2 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">Max Members</label>
              <input
                type="number"
                min="1"
                placeholder="100+"
                value={filters.maxMembers}
                onChange={(event) => updateFilter('maxMembers', event.target.value)}
                className="w-full px-4 py-2 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">Created After</label>
              <input
                type="date"
                value={filters.createdAfter}
                onChange={(event) => updateFilter('createdAfter', event.target.value)}
                className="w-full px-4 py-2 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">Created Before</label>
              <input
                type="date"
                value={filters.createdBefore}
                onChange={(event) => updateFilter('createdBefore', event.target.value)}
                className="w-full px-4 py-2 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        )}
      </div>

      <div className="space-y-4 max-h-[50rem] overflow-y-auto pr-2 custom-scrollbar">
        {groups.map((group) => (
          <div
            key={group.group_id}
            onClick={() => setSelectedGroupId(group.group_id)}
            className={`bg-white dark:bg-[#1E1E1E] rounded-2xl border-2 transition-all p-6 cursor-pointer group ${
              selectedGroupId === group.group_id
                ? 'border-blue-500 shadow-lg shadow-blue-500/10'
                : 'border-gray-100 dark:border-[#333333] hover:border-blue-300 dark:hover:border-blue-800 shadow-sm'
            }`}
          >
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
              <div className="flex-1 space-y-3">
                <div className="flex items-center gap-3">
                   <h3 className="font-bold text-xl text-gray-900 dark:text-white">{group.name}</h3>
                   <span className="px-2.5 py-0.5 rounded-lg bg-gray-100 dark:bg-[#2C2C2C] text-gray-500 dark:text-gray-400 text-xs font-bold uppercase tracking-wider">
                      {group.category || 'Uncategorized'}
                   </span>
                </div>
                
                <p className="text-gray-600 dark:text-[#B0B0B0] text-sm leading-relaxed line-clamp-2">
                  {group.description || 'No description provided.'}
                </p>

                <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                  <span className="font-semibold">Admins:</span>{' '}
                  {group.admin_summary || 'No admin listed'}
                </p>

                <div className="flex items-center gap-5 pt-1">
                   <div className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
                      <Users size={16} className="text-blue-500" />
                      <span className="text-sm font-bold">{group.member_count} members</span>
                   </div>
                   {group.is_member && (
                     <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 rounded-lg border border-emerald-100 dark:border-emerald-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-[10px] font-black uppercase tracking-tighter">Already Member</span>
                     </div>
                   )}
                </div>
              </div>

              <div className="shrink-0 flex items-center gap-3">
                {!group.is_member && !group.has_pending_request && (
                  <button
                    onClick={(e) => { e.stopPropagation(); handleJoin(group.group_id); }}
                    className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-500/20 transition-all"
                  >
                    <Plus size={18} />
                    Join Group
                  </button>
                )}
                {group.has_pending_request && (
                  <div className="px-6 py-2.5 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 font-bold rounded-xl border-2 border-amber-200 dark:border-amber-900/50 flex items-center gap-2">
                     <Clock size={16} />
                     Pending Approval
                  </div>
                )}
                {group.is_member && (
                  <button
                    onClick={(e) => { e.stopPropagation(); handleLeave(group.group_id); }}
                    className="flex items-center gap-2 px-6 py-2.5 border-2 border-red-200 dark:border-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/10 font-bold rounded-xl transition-all"
                  >
                    <LogOut size={18} />
                    Leave
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
        {groups.length === 0 && (
          <div className="p-20 text-center bg-gray-50 dark:bg-[#161616] rounded-3xl border border-dashed border-gray-200 dark:border-[#333333]">
             <Users size={48} className="mx-auto text-gray-300 dark:text-gray-700 mb-4" />
             <h3 className="text-lg font-bold text-gray-900 dark:text-white">No Groups Found</h3>
             <p className="text-gray-500">Try adjusting your search or filters to find what you're looking for.</p>
          </div>
        )}
      </div>

      {selectedGroup && isSelectedGroupAdmin && (
        <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl border border-gray-200 dark:border-[#333333] p-6 shadow-sm">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Edit Group Details</h2>
          <form className="space-y-4" onSubmit={handleUpdateGroupMetadata}>
            <input
              type="text"
              value={groupSettingsForm.name}
              onChange={(event) => updateGroupSettingsForm('name', event.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Group name"
              required
            />
            <input
              type="text"
              value={groupSettingsForm.category}
              onChange={(event) => updateGroupSettingsForm('category', event.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Category"
            />
            <textarea
              value={groupSettingsForm.description}
              onChange={(event) => updateGroupSettingsForm('description', event.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-28"
              placeholder="Description"
            />
            <button
              type="submit"
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-500/20 transition-all"
            >
              Save Group Details
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
