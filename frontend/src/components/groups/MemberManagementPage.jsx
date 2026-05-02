import { useState } from 'react';
import { X, UserCheck, UserX, ShieldCheck, LogOut, Users, Info, ShieldAlert } from 'lucide-react';
import { useGroupWorkspace } from './context';

export function MemberManagementPage() {
  const {
    selectedGroup,
    members,
    studentId,
    isSelectedGroupAdmin,
    handleRemoveMember,
    handlePromoteMember,
    handleDemoteSelf,
    handleLeave,
    pendingRequests,
    handleJoinRequestDecision,
    adminCount
  } = useGroupWorkspace();
  const [detailItem, setDetailItem] = useState(null);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Member Management</h1>
        <p className="text-gray-500 dark:text-gray-400">
          {selectedGroup ? `Manage membership and roles for ${selectedGroup.name}` : 'Select a group to manage its members and join requests.'}
        </p>
      </div>

      {selectedGroup && isSelectedGroupAdmin && pendingRequests.length > 0 && (
        <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl border border-gray-200 dark:border-[#333333] p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-orange-50 dark:bg-orange-900/20 rounded-xl">
                <UserCheck size={20} className="text-orange-600 dark:text-orange-400" />
              </div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Pending Requests</h2>
            </div>
            <span className="flex items-center justify-center bg-orange-500 text-white text-[11px] font-black px-3 py-1 rounded-full shadow-lg shadow-orange-500/20 uppercase tracking-tighter">
              {pendingRequests.length} New
            </span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {pendingRequests.map((request) => (
              <div
                key={request.request_id}
                className="bg-gray-50/50 dark:bg-[#252525]/50 rounded-2xl border border-gray-100 dark:border-[#333333] p-4 flex flex-col gap-4 group hover:border-orange-300 dark:hover:border-orange-900 transition-all cursor-pointer"
                onClick={() => setDetailItem(request)}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center text-orange-600 dark:text-orange-400 font-bold">
                    {request.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-gray-900 dark:text-white truncate">{request.name}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 truncate font-mono uppercase">{request.student_id}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => handleJoinRequestDecision(request.request_id, 'approved')}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2 rounded-xl transition-all shadow-md shadow-emerald-600/10"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => handleJoinRequestDecision(request.request_id, 'rejected')}
                    className="flex-1 bg-white dark:bg-[#2C2C2C] border border-gray-200 dark:border-[#333333] text-gray-600 dark:text-gray-300 text-xs font-bold py-2 rounded-xl hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-all"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl border border-gray-200 dark:border-[#333333] p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2.5 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
            <Users size={20} className="text-blue-600 dark:text-blue-400" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Group Members</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {selectedGroup ? (
            members.map((member) => (
              <div
                key={member.student_id}
                className={`rounded-2xl border transition-all p-5 flex flex-col gap-4 group cursor-pointer ${member.student_id === studentId
                    ? 'border-blue-400 dark:border-blue-800 bg-blue-50/20 dark:bg-blue-900/5 shadow-sm'
                    : 'border-gray-100 dark:border-[#333333] hover:border-blue-200 dark:hover:border-blue-900'
                  }`}
                onClick={() => setDetailItem(member)}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-lg ${member.is_admin
                      ? 'bg-yellow-100 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400 border border-yellow-200 dark:border-yellow-800/50 shadow-[0_0_12px_rgba(250,204,21,0.2)]'
                      : 'bg-gray-100 dark:bg-[#2C2C2C] text-gray-500 dark:text-gray-400'
                    }`}>
                    {member.name.charAt(0)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-bold text-gray-900 dark:text-white truncate">{member.name}</span>
                      {member.student_id === studentId && (
                        <span className="text-[9px] font-black uppercase tracking-tighter bg-blue-600 text-white px-1.5 py-0.5 rounded shadow-sm">You</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {member.is_admin ? (
                        <span className="text-[10px] font-bold text-yellow-600 dark:text-yellow-500 flex items-center gap-1">
                          <ShieldCheck size={10} />
                          Administrator
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Member</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-3 pt-4 border-t border-gray-100 dark:border-[#333333]" onClick={(e) => e.stopPropagation()}>
                  {/* Actions for other members */}
                  {isSelectedGroupAdmin && !member.is_admin && member.student_id !== studentId && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handlePromoteMember(member.student_id)}
                        className="flex-1 bg-white dark:bg-[#2C2C2C] border border-gray-200 dark:border-[#333333] text-gray-700 dark:text-gray-300 text-xs font-bold py-2 rounded-xl hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 transition-all"
                      >
                        Promote
                      </button>
                      <button
                        onClick={() => handleRemoveMember(member.student_id)}
                        className="flex-1 bg-white dark:bg-[#2C2C2C] border border-gray-200 dark:border-[#333333] text-red-500 text-xs font-bold py-2 rounded-xl hover:bg-red-50 transition-all"
                      >
                        Remove
                      </button>
                    </div>
                  )}

                  {/* Actions for self */}
                  {member.student_id === studentId && (
                    <div className="flex items-center gap-2">
                      {member.is_admin && (
                        <button
                          onClick={() => handleDemoteSelf()}
                          disabled={adminCount === 1}
                          className={`flex-1 text-xs font-bold py-2 rounded-xl transition-all ${adminCount === 1
                              ? 'bg-gray-100 dark:bg-[#2C2C2C] text-gray-400 dark:text-gray-600 cursor-not-allowed border border-gray-100 dark:border-[#333333]'
                              : 'bg-white dark:bg-[#2C2C2C] border border-amber-400/50 text-amber-600 dark:text-amber-500 hover:bg-amber-50'
                            }`}
                          title={adminCount === 1 ? 'Last admin cannot demote themselves. Assign another admin first.' : ''}
                        >
                          Demote
                        </button>
                      )}
                      <button
                        onClick={() => handleLeave(selectedGroup.group_id)}
                        disabled={member.is_admin && adminCount === 1 && members.length > 1}
                        className={`flex-1 text-xs font-bold py-2 rounded-xl transition-all flex items-center justify-center gap-2 ${member.is_admin && adminCount === 1 && members.length > 1
                            ? 'bg-gray-200 dark:bg-[#2C2C2C] text-gray-400 dark:text-gray-600 cursor-not-allowed border border-gray-100 dark:border-[#333333]'
                            : 'bg-red-600 hover:bg-red-700 text-white shadow-md shadow-red-600/10'
                          }`}
                        title={member.is_admin && adminCount === 1 && members.length > 1 ? 'Last admin cannot leave while other members remain. Promote another member to admin first.' : ''}
                      >
                        <LogOut size={12} />
                        Leave
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-full py-16 text-center bg-gray-50 dark:bg-[#161616] rounded-3xl border border-dashed border-gray-200 dark:border-[#333333]">
              <Users size={48} className="mx-auto text-gray-300 dark:text-gray-700 mb-4" />
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">No Group Selected</h3>
              <p className="text-gray-500">Please select a group from the sidebar to manage its roster.</p>
            </div>
          )}
        </div>
      </div>

      <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/30 rounded-2xl p-4 flex items-start gap-3">
        <ShieldAlert size={18} className="text-blue-600 shrink-0 mt-0.5" />
        <p className="text-xs text-blue-800 dark:text-blue-400 leading-relaxed font-medium">
          Administrators can approve new members, promote members to admin roles, and remove users from the group. Promoting a member grants them full management privileges.
        </p>
      </div>

      {/* Detail Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300" onClick={() => setDetailItem(null)}>
          <div className="w-full max-w-md bg-white dark:bg-[#1A1A1A] rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 p-8 text-center" onClick={(e) => e.stopPropagation()}>
            <div className="relative">
              <button
                onClick={() => setDetailItem(null)}
                className="absolute -top-4 -right-4 p-2.5 rounded-full hover:bg-gray-100 dark:hover:bg-[#2C2C2C] transition-colors"
              >
                <X size={20} className="text-gray-400" />
              </button>

              <div className="h-24 w-24 rounded-[2rem] bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white text-4xl font-bold shadow-2xl shadow-blue-500/30 mx-auto mb-6">
                {detailItem.name.charAt(0)}
              </div>

              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">{detailItem.name}</h3>
              <p className="text-sm text-blue-600 dark:text-blue-400 font-black uppercase tracking-[0.2em] mb-8">
                {detailItem.is_admin ? 'Administrator' : detailItem.request_id ? 'Prospective Member' : 'Active Member'}
              </p>

              <div className="space-y-4 pt-8 border-t border-gray-100 dark:border-[#333333]">
                <div className="bg-gray-50 dark:bg-[#252525] p-4 rounded-2xl text-left border border-gray-100 dark:border-[#333333]">
                  <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 block mb-1">Student Identifier</span>
                  <span className="text-lg font-mono text-gray-900 dark:text-white font-bold">{detailItem.student_id}</span>
                </div>

                <div className="bg-gray-50 dark:bg-[#252525] p-4 rounded-2xl text-left border border-gray-100 dark:border-[#333333]">
                  <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 block mb-1">Email Address</span>
                  <span className="text-base text-gray-900 dark:text-white font-bold break-all">{detailItem.email}</span>
                </div>
              </div>

              <button
                onClick={() => setDetailItem(null)}
                className="w-full mt-10 py-4 rounded-2xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-black uppercase tracking-widest hover:opacity-90 transition-all shadow-xl"
              >
                Dismiss Profile
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
