import { CalendarPlus, MapPin, Clock, Users, AlertCircle, CheckCircle2, XCircle, Info, Calendar } from 'lucide-react';
import { useGroupWorkspace } from './context';

function formatMemberConflicts(memberConflicts) {
  return memberConflicts.flatMap((member) =>
    (member.conflicts || []).map((conflict, index) => ({
      key: `${member.student_id}-${conflict.conflicting_id}-${index}`,
      text: `${member.name} (${member.student_id}) conflicts with ${conflict.type} ${conflict.conflicting_id} on ${conflict.day} ${conflict.start_time}-${conflict.end_time}`,
    })),
  );
}

export function GroupEventsPage() {
  const {
    selectedGroupId,
    selectedGroup,
    groupEventForm,
    updateGroupEventForm,
    handleCreateGroupEvent,
    groupEvents,
    groupEventConflicts,
    groupEventLocationConflicts,
    isOverridingCreate,
    overridingRespondEventId,
    overridingRespondConflicts,
    handleRespondToGroupEvent,
  } = useGroupWorkspace();

  const flattenedConflicts = formatMemberConflicts(groupEventConflicts);

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Group Events</h1>
        <p className="text-gray-500 dark:text-gray-400">
          {selectedGroup ? `Organize and coordinate activities for ${selectedGroup.name}.` : 'Select a group to manage events.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Creation Form */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl border border-gray-200 dark:border-[#333333] p-8 shadow-sm">
            <div className="flex items-center gap-3 mb-8">
              <div className="p-2.5 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
                <CalendarPlus size={24} className="text-blue-600 dark:text-blue-400" />
              </div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Create New Event</h2>
            </div>

            <form className="space-y-6" onSubmit={handleCreateGroupEvent}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">Event Title</label>
                  <input
                    type="text"
                    value={groupEventForm.title}
                    onChange={(event) => updateGroupEventForm('title', event.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g. Study Session"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">Location</label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={groupEventForm.location}
                      onChange={(event) => updateGroupEventForm('location', event.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Library Room B"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">Date</label>
                  <div className="relative">
                     <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                     <input
                        type="date"
                        value={groupEventForm.date}
                        onChange={(event) => updateGroupEventForm('date', event.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        required
                     />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">Start</label>
                    <input
                      type="time"
                      value={groupEventForm.startTime}
                      onChange={(event) => updateGroupEventForm('startTime', event.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">End</label>
                    <input
                      type="time"
                      value={groupEventForm.endTime}
                      onChange={(event) => updateGroupEventForm('endTime', event.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  disabled={!selectedGroupId}
                  className={`w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl font-black uppercase tracking-widest transition-all shadow-lg ${
                    isOverridingCreate 
                      ? 'bg-red-600 hover:bg-red-700 text-white shadow-red-500/20' 
                      : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/20 disabled:bg-gray-100 dark:disabled:bg-[#333333] disabled:text-gray-400 disabled:shadow-none'
                  }`}
                  onClick={(e) => {
                    if (isOverridingCreate) {
                      e.preventDefault();
                      handleCreateGroupEvent(null, true);
                    }
                  }}
                >
                  {isOverridingCreate ? (
                     <>
                        <AlertCircle size={20} />
                        Create Anyway (Override)
                     </>
                  ) : (
                     <>
                        <CheckCircle2 size={20} />
                        Establish Event
                     </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Conflict Panels */}
          {(flattenedConflicts.length > 0 || groupEventLocationConflicts.length > 0) && (
            <div className="space-y-4 animate-in fade-in slide-in-from-top-4 duration-300">
               {flattenedConflicts.length > 0 && (
                  <div className="bg-red-50 dark:bg-red-900/10 border-2 border-red-200 dark:border-red-900/30 rounded-3xl p-6">
                    <div className="flex items-center gap-3 text-red-800 dark:text-red-400 font-black uppercase tracking-widest text-sm mb-4">
                       <AlertCircle size={18} />
                       Member Conflicts Detected
                    </div>
                    <ul className="space-y-3">
                      {flattenedConflicts.map((item) => (
                        <li key={item.key} className="flex items-start gap-3 text-sm text-red-700 dark:text-red-300/80 leading-relaxed font-medium">
                           <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0 mt-1.5" />
                           {item.text}
                        </li>
                      ))}
                    </ul>
                  </div>
               )}

               {groupEventLocationConflicts.length > 0 && (
                  <div className="bg-orange-50 dark:bg-orange-900/10 border-2 border-orange-200 dark:border-orange-900/30 rounded-3xl p-6">
                    <div className="flex items-center gap-3 text-orange-800 dark:text-orange-400 font-black uppercase tracking-widest text-sm mb-4">
                       <MapPin size={18} />
                       Location Conflicts
                    </div>
                    <ul className="space-y-3">
                      {groupEventLocationConflicts.map((conflict, index) => (
                        <li key={`${conflict.conflicting_id}-${index}`} className="flex items-start gap-3 text-sm text-orange-700 dark:text-orange-300/80 leading-relaxed font-medium">
                           <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0 mt-1.5" />
                           {conflict.type} {conflict.conflicting_id} conflicts with this location on {conflict.day} {conflict.start_time}-{conflict.end_time}
                        </li>
                      ))}
                    </ul>
                  </div>
               )}
            </div>
          )}
        </div>

        {/* List Column */}
        <div className="space-y-6">
           <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl border border-gray-200 dark:border-[#333333] p-6 shadow-sm flex flex-col max-h-[50rem]">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                   <div className="p-2 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl">
                      <Clock size={20} className="text-indigo-600 dark:text-indigo-400" />
                   </div>
                   <h2 className="text-xl font-bold text-gray-900 dark:text-white">Upcoming</h2>
                </div>
                <span className="bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 text-[10px] font-black px-2 py-1 rounded-lg uppercase tracking-tighter">
                   {groupEvents.length} Total
                </span>
              </div>

              {!selectedGroupId ? (
                <div className="py-20 text-center text-gray-400 flex flex-col items-center gap-4">
                   <Users size={48} className="opacity-20" />
                   <p className="text-sm font-bold uppercase tracking-widest">Select a Group</p>
                </div>
              ) : groupEvents.length === 0 ? (
                <div className="py-20 text-center text-gray-400 flex flex-col items-center gap-4 border-2 border-dashed border-gray-100 dark:border-[#2C2C2C] rounded-2xl">
                   <Calendar size={48} className="opacity-20" />
                   <p className="text-sm font-bold uppercase tracking-widest">No Events Found</p>
                </div>
              ) : (
                <div className="space-y-4 overflow-y-auto pr-2 custom-scrollbar">
                  {groupEvents.map((event) => (
                    <div
                      key={event.event_id}
                      className="group p-5 rounded-2xl border border-gray-100 dark:border-[#333333] bg-gray-50/50 dark:bg-[#252525]/50 hover:bg-white dark:hover:bg-[#2C2C2C] hover:border-indigo-300 dark:hover:border-indigo-900 transition-all shadow-sm"
                    >
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-3">
                           <div>
                              <h3 className="font-bold text-gray-900 dark:text-white mb-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{event.title}</h3>
                              <div className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400 text-xs font-medium">
                                 <Calendar size={12} />
                                 <span>{event.date}</span>
                                 <span className="mx-1">•</span>
                                 <Clock size={12} />
                                 <span>{event.start_time}-{event.end_time}</span>
                              </div>
                           </div>
                           <div className="px-2 py-1 rounded-lg bg-white dark:bg-[#1E1E1E] border border-gray-200 dark:border-[#333333] flex items-center gap-1.5 text-[10px] font-black text-gray-500 uppercase tracking-tighter shadow-sm shrink-0">
                              <MapPin size={10} className="text-indigo-500" />
                              {event.location}
                           </div>
                        </div>

                        <div className="flex items-center justify-between gap-4 pt-4 border-t border-gray-100 dark:border-[#333333]">
                           <div className="flex items-center gap-2 text-[10px] text-gray-400 font-bold uppercase tracking-widest">
                              <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-[10px] text-blue-600">
                                 {event.organizer_name.charAt(0)}
                              </div>
                              <span className="truncate max-w-[80px]">{event.organizer_name}</span>
                           </div>
                           
                           <div className="flex items-center gap-3 text-[10px] font-black uppercase">
                              <div className="flex flex-col items-end">
                                 <span className="text-emerald-500">{event.accepted_count} YES</span>
                                 <span className="text-red-500">{event.rejected_count} NO</span>
                              </div>
                           </div>
                        </div>

                        {overridingRespondEventId === event.event_id && overridingRespondConflicts.length > 0 && (
                          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/30 text-[10px] text-red-700 dark:text-red-300 animate-in zoom-in-95">
                            <p className="font-black uppercase tracking-widest mb-2 flex items-center gap-1.5">
                               <AlertCircle size={12} />
                               Schedule Conflicts
                            </p>
                            <ul className="space-y-1">
                              {overridingRespondConflicts.map((c, i) => (
                                <li key={i} className="font-medium opacity-80">{c.type} {c.conflicting_id} ({c.day} {c.start_time})</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <div className="pt-2">
                          {event.my_response_status === 'pending' ? (
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                onClick={() => handleRespondToGroupEvent(event.event_id, 'accepted', overridingRespondEventId === event.event_id)}
                                className={`py-2 rounded-xl text-[10px] font-black uppercase tracking-widest text-white transition-all shadow-md ${
                                  overridingRespondEventId === event.event_id ? 'bg-red-600 hover:bg-red-700 shadow-red-500/20' : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20'
                                }`}
                              >
                                {overridingRespondEventId === event.event_id ? 'Accept Anyway' : 'Accept'}
                              </button>
                              <button
                                onClick={() => handleRespondToGroupEvent(event.event_id, 'rejected')}
                                className="py-2 rounded-xl text-[10px] font-black uppercase tracking-widest text-gray-500 hover:text-red-600 border border-gray-200 dark:border-[#333333] hover:bg-red-50 dark:hover:bg-red-900/10 transition-all"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <div className={`py-2 rounded-xl text-[11px] font-black text-center uppercase tracking-widest flex items-center justify-center gap-2 ${
                              event.my_response_status === 'accepted'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-800'
                                : 'bg-gray-100 text-gray-500 dark:bg-[#161616] dark:text-gray-400 border border-gray-200 dark:border-[#333333]'
                            }`}>
                              {event.my_response_status === 'accepted' ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                              {event.my_response_status}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
           </div>

           <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/30 rounded-2xl p-4 flex items-start gap-3">
              <Info size={18} className="text-blue-600 shrink-0 mt-0.5" />
              <p className="text-[11px] text-blue-800 dark:text-blue-300 leading-relaxed font-medium">
                Organizers are notified of member schedule overlaps, but they can still proceed with event creation. Members will have the final choice to accept or reject.
              </p>
           </div>
        </div>
      </div>
    </div>
  );
}
