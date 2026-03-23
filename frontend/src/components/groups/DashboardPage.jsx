import { AppCard } from '../ui';
import { useGroupWorkspace } from './context';

export function DashboardPage() {
  const { groups, selectedGroup, pendingRequests, members, availabilityRows } = useGroupWorkspace();

  const memberCount = selectedGroup ? members.length : 0;

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <AppCard className="max-w-none">
        <h2 className="text-xl font-semibold mb-4">Dashboard</h2>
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
            <div className="text-2xl font-semibold mt-1">{memberCount}</div>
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
          <div className="space-y-2">
            <h3 className="font-semibold">{selectedGroup.name}</h3>
            <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">
              {selectedGroup.category || 'Uncategorized'} • {selectedGroup.member_count} members
            </p>
            <p className="text-sm text-[#495057] dark:text-[#B0B0B0]">{selectedGroup.description || 'No description.'}</p>
          </div>
        ) : (
          <p className="text-sm text-[#6C757D]">Select a group from the top selector or Find Groups page.</p>
        )}
      </AppCard>
    </div>
  );
}
