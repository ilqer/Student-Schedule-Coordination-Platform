import { AppCard } from '../ui';
import { useGroupWorkspace } from './context';
import { GroupSelectionCard } from './shared';

export function JoinRequestsPage() {
  const { selectedGroup, isSelectedGroupAdmin, pendingRequests, handleJoinRequestDecision } = useGroupWorkspace();

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <GroupSelectionCard title="Pending Join Requests" />

      <AppCard className="max-w-none">
        <h2 className="text-xl font-semibold mb-4">Requests</h2>
        {!selectedGroup ? <p className="text-sm text-[#6C757D]">Select a group first.</p> : null}
        {selectedGroup && !isSelectedGroupAdmin ? (
          <p className="text-sm text-[#6C757D]">Only admins can see pending requests.</p>
        ) : null}
        {selectedGroup && isSelectedGroupAdmin ? (
          <div className="space-y-2">
            {pendingRequests.map((request) => (
              <div
                key={request.request_id}
                className="flex items-center justify-between rounded-lg border border-[#CED4DA]/60 dark:border-[#333333]/60 p-3"
              >
                <div>
                  <div className="font-medium">{request.name}</div>
                  <div className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">
                    {request.student_id} • {request.email}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="px-2.5 py-1.5 rounded-lg text-sm bg-emerald-600 text-white"
                    onClick={() => handleJoinRequestDecision(request.request_id, 'approved')}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    className="px-2.5 py-1.5 rounded-lg text-sm border border-[#CED4DA] dark:border-[#333333]"
                    onClick={() => handleJoinRequestDecision(request.request_id, 'rejected')}
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
            {pendingRequests.length === 0 ? <p className="text-sm text-[#6C757D]">No pending requests.</p> : null}
          </div>
        ) : null}
      </AppCard>
    </div>
  );
}
