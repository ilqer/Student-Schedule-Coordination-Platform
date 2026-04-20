import { useState } from 'react';
import { X } from 'lucide-react';
import { AppCard } from '../ui';
import { useGroupWorkspace } from './context';

export function MemberManagementPage() {
  const { selectedGroup, members, studentId, isSelectedGroupAdmin, handleRemoveMember, handlePromoteMember, handleDemoteSelf, handleLeave, pendingRequests, handleJoinRequestDecision } = useGroupWorkspace();
  const [detailItem, setDetailItem] = useState(null);

  return (
    <div className="space-y-6">
      {selectedGroup && isSelectedGroupAdmin && pendingRequests.length > 0 && (
        <AppCard className="max-w-none w-full">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold">Pending Join Requests</h2>
            <span className="flex items-center justify-center bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-400 text-xs font-bold px-2.5 py-1 rounded-full border border-blue-200 dark:border-blue-800/50">
              {pendingRequests.length}
            </span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {pendingRequests.map((request) => (
              <div
                key={request.request_id}
                className="flex flex-col rounded-lg border border-[#CED4DA]/60 dark:border-[#333333]/60 p-4 gap-3 bg-[#F8F9FA] dark:bg-[#121212]/30 cursor-pointer hover:ring-2 hover:ring-[#0D6EFD]/50 transition-all group h-full"
                onClick={() => setDetailItem(request)}
              >
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate">{request.name}</div>
                  <div className="text-sm text-[#6C757D] dark:text-[#A0A0A0] truncate">
                    {request.student_id} • {request.email}
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-auto pt-3 border-t border-[#CED4DA]/40 dark:border-[#333333]/40" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="flex-1 px-2.5 py-1.5 rounded-lg text-sm bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (window.confirm(`Are you sure you want to approve ${request.name}?`)) {
                        handleJoinRequestDecision(request.request_id, 'approved');
                      }
                    }}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    className="flex-1 px-2.5 py-1.5 rounded-lg text-sm border border-[#CED4DA] dark:border-[#333333] hover:bg-[#F8F9FA] dark:hover:bg-[#333333] transition-colors"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (window.confirm(`Are you sure you want to reject ${request.name}?`)) {
                        handleJoinRequestDecision(request.request_id, 'rejected');
                      }
                    }}
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </AppCard>
      )}

      <AppCard className="max-w-none w-full">
        <h2 className="text-xl font-semibold mb-4">Members</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {selectedGroup ? (
            members.map((member) => (
              <div
                key={member.student_id}
                className="flex flex-col rounded-lg border border-[#CED4DA]/60 dark:border-[#333333]/60 p-4 gap-3 overflow-hidden h-full bg-[#F8F9FA] dark:bg-[#121212]/30 cursor-pointer hover:ring-2 hover:ring-[#0D6EFD]/50 transition-all group"
                onClick={() => setDetailItem(member)}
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
                {/* Actions for other members */}
                {isSelectedGroupAdmin && !member.is_admin && member.student_id !== studentId ? (
                  <div className="flex items-center gap-2 mt-auto pt-3 border-t border-[#CED4DA]/40 dark:border-[#333333]/40" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="flex-1 px-2.5 py-1.5 rounded-lg text-sm border border-[#CED4DA] dark:border-[#333333] hover:bg-[#F8F9FA] dark:hover:bg-[#333333] transition-colors"
                      onClick={(e) => {
                        e.stopPropagation();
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
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm(`Are you sure you want to remove ${member.name} from the group?`)) {
                          handleRemoveMember(member.student_id);
                        }
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ) : null}

                {/* Actions for self */}
                {member.student_id === studentId ? (
                  <div className="flex items-center gap-2 mt-auto pt-3 border-t border-[#CED4DA]/40 dark:border-[#333333]/40" onClick={(e) => e.stopPropagation()}>
                    {member.is_admin ? (
                      <button
                        type="button"
                        className="flex-1 px-2.5 py-1.5 rounded-lg text-sm border border-amber-500 text-amber-600 dark:text-amber-500 hover:bg-amber-500 hover:text-white transition-colors"
                        onClick={(e) => {
                          e.stopPropagation();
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
                      className="flex-1 px-2.5 py-1.5 rounded-lg text-sm border border-red-500 text-red-500 hover:bg-red-500 hover:text-white transition-colors"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm("Are you sure you want to leave this group entirely?")) {
                          handleLeave(selectedGroup.group_id);
                        }
                      }}
                    >
                      Leave Group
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

      {/* Detail Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm transition-all animate-in fade-in duration-200" onClick={() => setDetailItem(null)}>
          <div className="w-full max-w-md bg-white dark:bg-[#1A1A1A] rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200" onClick={(e) => e.stopPropagation()}>
            <div className="relative p-6">
              <button
                onClick={() => setDetailItem(null)}
                className="absolute top-4 right-4 p-2 rounded-full hover:bg-[#F1F3F5] dark:hover:bg-[#2C2C2C] transition-colors"
              >
                <X size={20} className="text-[#6C757D] dark:text-[#A0A0A0]" />
              </button>

              <div className="flex flex-col items-center text-center space-y-4">
                <div className="h-20 w-20 rounded-full bg-gradient-to-br from-[#0D6EFD] to-[#3B82F6] flex items-center justify-center text-white text-3xl font-bold shadow-lg">
                  {detailItem.name.charAt(0)}
                </div>

                <div>
                  <h3 className="text-2xl font-bold text-[#212529] dark:text-[#E0E0E0]">{detailItem.name}</h3>
                  <p className="text-sm text-blue-600 dark:text-blue-400 font-medium">
                    {detailItem.is_admin ? 'Group Administrator' : detailItem.request_id ? 'Prospective Member' : 'Member'}
                  </p>
                </div>

                <div className="w-full space-y-3 pt-6 border-t border-[#CED4DA]/40 dark:border-[#333333]/40">
                  <div className="flex flex-col items-start px-2">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-[#6C757D] dark:text-[#A0A0A0] mb-0.5">Student ID</span>
                    <span className="text-lg font-mono text-[#212529] dark:text-[#E0E0E0]">{detailItem.student_id}</span>
                  </div>

                  <div className="flex flex-col items-start px-2">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-[#6C757D] dark:text-[#A0A0A0] mb-0.5">Email Address</span>
                    <span className="text-lg text-[#212529] dark:text-[#E0E0E0] break-all">{detailItem.email}</span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setDetailItem(null)}
                className="w-full mt-8 py-3 rounded-xl bg-[#F1F3F5] dark:bg-[#2C2C2C] text-[#212529] dark:text-[#E0E0E0] font-semibold hover:opacity-90 transition-opacity"
              >
                Close details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
