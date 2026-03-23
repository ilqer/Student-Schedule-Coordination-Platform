import { AppCard } from '../ui';
import { useGroupWorkspace } from './context';
import { GroupSelectionCard } from './shared';

export function MemberManagementPage() {
  const { selectedGroup, members, studentId, handleRemoveMember } = useGroupWorkspace();

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <GroupSelectionCard
        title="Member Management"
        description="Policy: last admin cannot leave or be removed while other members remain."
      />

      <AppCard className="max-w-none">
        <h2 className="text-xl font-semibold mb-4">Members</h2>
        <div className="space-y-2">
          {selectedGroup ? (
            members.map((member) => (
              <div
                key={member.student_id}
                className="flex items-center justify-between rounded-lg border border-[#CED4DA]/60 dark:border-[#333333]/60 p-3"
              >
                <div>
                  <div className="font-medium">{member.name}</div>
                  <div className="text-sm text-[#6C757D] dark:text-[#A0A0A0]">
                    {member.student_id} • {member.email}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {member.is_admin ? (
                    <span className="text-xs px-2 py-1 rounded bg-[#F1F3F5] dark:bg-[#2C2C2C]">Admin</span>
                  ) : null}
                  {member.student_id !== studentId ? (
                    <button
                      type="button"
                      className="px-2.5 py-1.5 rounded-lg text-sm border border-[#CED4DA] dark:border-[#333333]"
                      onClick={() => handleRemoveMember(member.student_id)}
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-[#6C757D]">Select a group to manage members.</p>
          )}
        </div>
      </AppCard>
    </div>
  );
}
