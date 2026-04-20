import { AppCard } from '../ui';
import { useGroupWorkspace } from './context';

export function MemberManagementPage() {
  const { selectedGroup, members, studentId, isSelectedGroupAdmin, handleRemoveMember, handlePromoteMember } = useGroupWorkspace();

  return (
    <div>
      <AppCard className="max-w-none w-full">
        <h2 className="text-xl font-semibold mb-4">Members</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {selectedGroup ? (
            members.map((member) => (
              <div
                key={member.student_id}
                className="flex flex-col rounded-lg border border-[#CED4DA]/60 dark:border-[#333333]/60 p-4 gap-3 overflow-hidden h-full"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 font-medium flex-wrap mb-1">
                    <span className="truncate">{member.name}</span>
                    {member.is_admin ? (
                      <span className="text-xs px-2 py-1 rounded bg-gradient-to-r from-yellow-100 to-yellow-50 dark:from-yellow-900/40 dark:to-yellow-800/20 text-yellow-700 dark:text-yellow-400 border border-yellow-300 dark:border-yellow-600/50 shadow-[0_0_12px_rgba(250,204,21,0.3)] shrink-0 font-medium">
                        Admin
                      </span>
                    ) : (
                      <span className="text-xs px-2 py-1 rounded bg-[#F1F3F5] dark:bg-[#2C2C2C] text-[#6C757D] dark:text-[#A0A0A0] shrink-0 font-medium">
                        Member
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-[#6C757D] dark:text-[#A0A0A0] truncate">
                    {member.student_id} • {member.email}
                  </div>
                </div>
                {isSelectedGroupAdmin && !member.is_admin && member.student_id !== studentId ? (
                  <div className="flex items-center gap-2 mt-auto pt-3 border-t border-[#CED4DA]/40 dark:border-[#333333]/40">
                    <button
                      type="button"
                      className="flex-1 px-2.5 py-1.5 rounded-lg text-sm border border-[#CED4DA] dark:border-[#333333] hover:bg-[#F8F9FA] dark:hover:bg-[#333333] transition-colors"
                      onClick={() => {
                        if (window.confirm(`Are you sure you want to promote ${member.name} to Admin?`)) {
                          handlePromoteMember(member.student_id);
                        }
                      }}
                    >
                      Promote
                    </button>
                    <button
                      type="button"
                      className="flex-1 px-2.5 py-1.5 rounded-lg text-sm border border-red-500 text-red-500 hover:bg-red-500 hover:text-white transition-colors"
                      onClick={() => {
                        if (window.confirm(`Are you sure you want to remove ${member.name} from the group?`)) {
                          handleRemoveMember(member.student_id);
                        }
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ) : null}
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
