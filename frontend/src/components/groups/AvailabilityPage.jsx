import { Calculator, Calendar, Clock, Info } from 'lucide-react';
import { useGroupWorkspace } from './context';
import { AvailabilityResultsTable } from './shared';

export function AvailabilityPage() {
  const { DAY_OPTIONS, availabilityForm, updateAvailabilityForm, handleLoadAvailability, availabilityRows, selectedGroup } =
    useGroupWorkspace();

  const selectClassName =
    'w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-[#333333] dark:bg-[#2C2C2C] dark:text-white transition-all cursor-pointer shadow-sm';

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Collective Availability</h1>
        <p className="text-gray-500 dark:text-gray-400">
          Analyze overlapping free time and identify conflicts across all group members.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Filters Card */}
        <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl border border-gray-200 dark:border-[#333333] p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2.5 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
              <Calendar size={20} className="text-blue-600 dark:text-blue-400" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Analysis Parameters</h2>
          </div>

          <form className="space-y-6" onSubmit={handleLoadAvailability}>
            <div>
              <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-3 px-1">Selected Day</label>
              <div className="flex flex-wrap gap-2">
                {DAY_OPTIONS.map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => updateAvailabilityForm('day', day)}
                    className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                      availabilityForm.day === day
                        ? "bg-blue-600 text-white shadow-lg shadow-blue-500/20"
                        : "bg-gray-100 dark:bg-[#2C2C2C] text-gray-500 dark:text-gray-400 hover:bg-gray-200"
                    }`}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               <div>
                  <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">Slot Duration (Min)</label>
                  <input
                    type="number"
                    value={availabilityForm.slotMinutes}
                    onChange={(event) => updateAvailabilityForm('slotMinutes', event.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    min="15"
                    step="15"
                  />
               </div>
               <div className="hidden md:block" /> {/* Spacer */}

               <div>
                  <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">Start Time</label>
                  <div className="relative">
                     <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                     <input
                        type="time"
                        value={availabilityForm.startTime}
                        onChange={(event) => updateAvailabilityForm('startTime', event.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                     />
                  </div>
               </div>

               <div>
                  <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 px-1">End Time</label>
                  <div className="relative">
                     <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                     <input
                        type="time"
                        value={availabilityForm.endTime}
                        onChange={(event) => updateAvailabilityForm('endTime', event.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                     />
                  </div>
               </div>
            </div>

            <div className="pt-4 border-t border-gray-100 dark:border-[#333333]">
              <button
                type="submit"
                disabled={!selectedGroup}
                className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-200 dark:disabled:bg-[#333333] disabled:text-gray-400 text-white font-bold py-3 rounded-xl shadow-lg shadow-blue-500/20 transition-all"
              >
                <Calculator size={18} />
                Run Availability Scan
              </button>
            </div>
          </form>
        </div>

        {/* Results Card */}
        <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl border border-gray-200 dark:border-[#333333] overflow-hidden shadow-sm flex flex-col">
          <div className="p-6 border-b border-gray-100 dark:border-[#333333] bg-gray-50/50 dark:bg-[#252525]/50 flex items-center justify-between">
            <div className="flex items-center gap-3">
               <div className="p-2 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg">
                  <Calculator className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
               </div>
               <h2 className="text-xl font-bold text-gray-900 dark:text-white">Results View</h2>
            </div>
            {availabilityRows.length > 0 && (
               <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-100">
                  Computed
               </span>
            )}
          </div>
          
          <div className="flex-1 overflow-auto custom-scrollbar">
             {availabilityRows.length === 0 ? (
               <div className="h-full flex flex-col items-center justify-center py-20 px-8 text-center">
                  <div className="w-16 h-16 bg-gray-50 dark:bg-[#252525] rounded-full flex items-center justify-center mb-4">
                     <Info className="w-8 h-8 text-gray-300 dark:text-gray-600" />
                  </div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">No Data Calculated</h3>
                  <p className="text-gray-500 text-sm max-w-xs">
                     {selectedGroup 
                       ? "Adjust the parameters and click the button to scan the group's schedule."
                       : "Please select a group from the sidebar first."}
                  </p>
               </div>
             ) : (
               <div className="p-0">
                  <AvailabilityResultsTable rows={availabilityRows} />
               </div>
             )}
          </div>
        </div>
      </div>

      <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/30 rounded-2xl p-4 flex items-start gap-3">
         <Info size={18} className="text-blue-600 shrink-0 mt-0.5" />
         <p className="text-xs text-blue-800 dark:text-blue-400 leading-relaxed font-medium">
           Availability is calculated by cross-referencing the personal schedules of all current group members. Time intervals marked as "Available" are free for every member.
         </p>
      </div>
    </div>
  );
}
