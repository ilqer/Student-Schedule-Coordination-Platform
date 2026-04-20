import { AppCard } from '../ui';
import { useGroupWorkspace } from './context';

export function JoinRequestsPage() {
  const { selectedGroup, isSelectedGroupAdmin, pendingRequests, handleJoinRequestDecision } = useGroupWorkspace();

  return (
    <div>
      <AppCard className="max-w-none w-full">
        <h2 className="text-xl font-semibold mb-2">Join Requests</h2>
        <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">
          Pending join requests have been moved to the <span className="font-medium text-[#212529] dark:text-[#E0E0E0]">Member Management</span> tab for unified administration.
        </p>
      </AppCard>
    </div>
  );
}
