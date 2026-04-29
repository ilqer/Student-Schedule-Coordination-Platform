import { Link } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';
import { AppCard } from '../ui';
import { useGroupWorkspace } from './context';

export function DashboardPage() {
  const { groups, selectedGroup, pendingRequests, members, availabilityRows, adminCount, isSelectedGroupAdmin, handleDemoteSelf, handleLeave } = useGroupWorkspace();

  const memberCount = selectedGroup ? members.length : 0;

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <AppCard className="max-w-none">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-xl font-semibold">Dashboard</h2>
          <Link
            to="/schedule"
            className="inline-flex w-fit items-center justify-center gap-2 rounded-lg bg-[#0D6EFD] px-3 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            <CalendarDays size={16} />
            Personal Schedule
          </Link>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="rounded-lg border border-[#CED4DA]/60 dark:border-[#333333]/60 p-3">
            <div className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">Visible Groups</div>
            <div className="text-2xl font-semibold mt-1">{groups.length}</div>
          </div>
          <div className="rounded-lg border border-[#CED4DA]/60 dark:border-[#333333]/60 p-3">
            <div className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">Pending Requests</div>
            <div className="text-2xl font-semibold mt-1">{pendingRequests.length}</div>
          </div>
          <div className="rounded-lg border border-[#CED4DA]/60 dark:border-[#333333]/60 p-3">
            <div className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">Selected Group Members</div>
            <div className="text-2xl font-semibold mt-1">
              {memberCount} <span className="text-sm font-normal text-[#6C757D] dark:text-[#A0A0A0] ml-1">({adminCount} Admin{adminCount !== 1 ? 's' : ''})</span>
            </div>
          </div>
          <div className="rounded-lg border border-[#CED4DA]/60 dark:border-[#333333]/60 p-3">
            <div className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">Availability Rows</div>
            <div className="text-2xl font-semibold mt-1">{availabilityRows.length}</div>
          </div>
        </div>
      </AppCard>

      <AppCard className="max-w-none">
        <h2 className="text-xl font-semibold mb-4">Current Selection</h2>
        {selectedGroup ? (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-semibold text-lg">{selectedGroup.name}</h3>
                  {isSelectedGroupAdmin ? (
                    <span className="text-xs px-2 py-1 rounded bg-gradient-to-r from-yellow-100 to-yellow-50 dark:from-yellow-900/40 dark:to-yellow-800/20 text-yellow-700 dark:text-yellow-400 border border-yellow-300 dark:border-yellow-600/50 shadow-[0_0_12px_rgba(250,204,21,0.3)] shrink-0 font-medium">
                      Admin
                    </span>
                  ) : (
                    <span className="text-xs px-2 py-1 rounded bg-[#F1F3F5] dark:bg-[#2C2C2C] text-[#6C757D] dark:text-[#A0A0A0] shrink-0 font-medium">
                      Member
                    </span>
                  )}
                </div>
                <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">
                  {selectedGroup.category || 'Uncategorized'} • {selectedGroup.member_count} total members
                </p>
              </div>
              <div className="flex flex-col gap-2 shrink-0">
                {isSelectedGroupAdmin ? (
                  <button
                    type="button"
                    className="px-3 py-1.5 rounded-lg text-sm border border-amber-500 text-amber-600 dark:text-amber-500 hover:bg-amber-500 hover:text-white transition-colors"
                    onClick={() => {
                        if (window.confirm("Are you sure you want to demote yourself? You will lose administrative access to this group.")) {
                            handleDemoteSelf();
                        }
                    }}
                  >
                    Demote Self
                  </button>
                ) : null}
                <button
                  type="button"
                  className="px-3 py-1.5 rounded-lg text-sm border border-red-500 text-red-500 hover:bg-red-500 hover:text-white transition-colors"
                  onClick={() => {
                      if (window.confirm("Are you sure you want to leave this group entirely?")) {
                          handleLeave(selectedGroup.group_id);
                      }
                  }}
                >
                  Leave Group
                </button>
              </div>
            </div>
            <p className="text-sm text-[#495057] dark:text-[#B0B0B0] pt-3 border-t border-[#CED4DA]/40 dark:border-[#333333]/40">
              {selectedGroup.description || 'No description.'}
            </p>
          </div>
        ) : (
          <p className="text-sm text-[#6C757D]">Select a group from the top selector or Find Groups page.</p>
        )}
      </AppCard>
    </div>
  );
}
