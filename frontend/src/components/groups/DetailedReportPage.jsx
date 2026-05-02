import { useEffect, useState } from 'react';
import { Lock, BarChart3, Users, Network, TrendingUp, Info, PieChart, Activity } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { useGroupWorkspace } from './context';

export function DetailedReportPage() {
  const { selectedGroup, selectedGroupId, studentId } = useGroupWorkspace();
  const [reportData, setReportData] = useState(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadReport() {
      setIsLoading(true);
      setError(null);
      
      try {
        const queryParams = new URLSearchParams({});
        if (selectedGroupId) {
          queryParams.append('group_id', selectedGroupId);
        }
        
        const response = await fetch(`/api/groups/report?${queryParams.toString()}`, {
          headers: {
            'Content-Type': 'application/json',
            'X-Student-Id': studentId,
          },
        });
        
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Failed to load report generated data.');
        }
        setReportData(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    }

    if (studentId) {
      loadReport();
    }
  }, [selectedGroupId, studentId]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-40 gap-4 text-gray-400">
        <Activity size={48} className="animate-pulse text-blue-500" />
        <p className="font-bold text-lg animate-pulse">Aggregating Platform Intelligence...</p>
      </div>
    );
  }

  if (error && error.includes('Access Denied')) {
    return (
      <div className="bg-white dark:bg-[#1E1E1E] rounded-[2.5rem] border-2 border-dashed border-red-200 dark:border-red-900/30 p-12 text-center flex flex-col items-center gap-4">
        <div className="h-20 w-20 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center text-red-500">
          <Lock size={40} />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Restricted Access</h2>
        <p className="text-gray-500 dark:text-gray-400 max-w-md mx-auto leading-relaxed">
          {error}
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/50 p-6 rounded-2xl text-red-700 dark:text-red-400 font-bold">
        Critical Analysis Error: {error}
      </div>
    );
  }

  if (!reportData) return null;

  const CHART_COLORS = ['#3B82F6', '#10B981', '#8B5CF6', '#F59E0B', '#EF4444'];

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-black text-gray-900 dark:text-white tracking-tight italic uppercase">System Intel</h1>
        <p className="text-gray-500 dark:text-gray-400 font-medium">Platform-wide distribution and localized group dynamics.</p>
      </div>

      {/* GLOBAL REPORT: Category Distribution */}
      <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl border border-gray-200 dark:border-[#333333] p-8 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
           <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-2xl">
                <Network size={28} className="text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Platform Distribution</h2>
                <p className="text-sm text-gray-500">Global analytics for student collective categories.</p>
              </div>
           </div>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
           <div className="overflow-hidden border border-gray-100 dark:border-[#333333] rounded-2xl shadow-sm">
              <table className="w-full text-left">
                <thead className="bg-gray-50 dark:bg-[#252525] border-b border-gray-100 dark:border-[#333333]">
                  <tr>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Category</th>
                    <th className="px-6 py-4 text-center text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Groups</th>
                    <th className="px-6 py-4 text-center text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Avg size</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-[#333333]">
                  {reportData.global_stats.map((stat, i) => (
                    <tr key={i} className="hover:bg-gray-50/50 dark:hover:bg-[#161616]/50 transition-colors">
                      <td className="px-6 py-5 font-bold text-gray-900 dark:text-white">{stat.category}</td>
                      <td className="px-6 py-5 text-center font-mono text-blue-600 dark:text-blue-400 font-bold">{stat.num_groups}</td>
                      <td className="px-6 py-5 text-center font-mono text-gray-500">{stat.avg_members.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
           </div>

           <div className="h-80 bg-gray-50/50 dark:bg-[#161616]/50 rounded-[2.5rem] p-6 border-2 border-dashed border-gray-200 dark:border-[#333333]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={reportData.global_stats} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#88888822" />
                  <XAxis dataKey="category" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700 }} />
                  <Tooltip 
                    cursor={{ fill: 'rgba(59, 130, 246, 0.05)' }}
                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)', padding: '12px' }}
                  />
                  <Bar dataKey="num_groups" radius={[8, 8, 0, 0]} barSize={40}>
                    {reportData.global_stats.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
           </div>
        </div>
      </div>

      {/* LOCAL REPORT: For specific selected group */}
      {reportData.local_stats ? (
        <div className="bg-white dark:bg-[#1E1E1E] rounded-[3rem] border border-gray-200 dark:border-[#333333] p-10 shadow-sm relative overflow-hidden">
          <div className="flex items-center gap-4 mb-10">
            <div className="p-3 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl">
              <BarChart3 size={28} className="text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
               <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Localized Insights</h2>
               <p className="text-sm text-gray-500 font-bold uppercase tracking-widest">{reportData.local_stats.basic_info.name}</p>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
            <div className="bg-gray-50/50 dark:bg-[#252525]/50 p-6 rounded-3xl border border-gray-100 dark:border-[#333333]">
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Category Cluster</p>
              <p className="text-xl font-black text-gray-900 dark:text-white">{reportData.local_stats.basic_info.category}</p>
            </div>
            <div className="bg-gray-50/50 dark:bg-[#252525]/50 p-6 rounded-3xl border border-gray-100 dark:border-[#333333]">
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Roster Volume</p>
              <p className="text-xl font-black text-gray-900 dark:text-white">{reportData.local_stats.basic_info.total_size} Members</p>
            </div>
            <div className="bg-gray-50/50 dark:bg-[#252525]/50 p-6 rounded-3xl border border-gray-100 dark:border-[#333333]">
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Internal Standing</p>
              <p className={`text-xl font-black ${reportData.local_stats.is_admin ? 'text-amber-500' : 'text-blue-500'}`}>
                {reportData.local_stats.is_admin ? 'CORE ADMIN' : reportData.local_stats.is_member ? 'MEMBER' : 'EXTERN'}
              </p>
            </div>
          </div>
          
          {reportData.local_stats.basic_info.description && (
             <div className="mb-12 max-w-2xl">
               <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Operational Objective</p>
               <p className="text-gray-600 dark:text-[#B0B0B0] leading-relaxed text-lg italic underline decoration-blue-500/20 underline-offset-8 font-medium">
                 "{reportData.local_stats.basic_info.description}"
               </p>
             </div>
          )}

          {/* Engagement Profile - Only runs if Admin */}
          {reportData.local_stats.is_admin ? (
            <div className="pt-10 border-t border-gray-100 dark:border-[#333333]">
              <div className="flex items-center gap-3 mb-6">
                <TrendingUp size={24} className="text-emerald-500" />
                <h3 className="text-xl font-bold text-gray-900 dark:text-white">Engagement Delta Profile</h3>
              </div>
              
              <div className="overflow-x-auto bg-gray-50 dark:bg-[#161616] rounded-[2rem] border border-gray-100 dark:border-[#333333]">
                <table className="w-full text-left">
                  <thead className="bg-white/50 dark:bg-white/5">
                    <tr>
                      <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Class Role</th>
                      <th className="px-8 py-5 text-center text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Population</th>
                      <th className="px-8 py-5 text-center text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Min Commit</th>
                      <th className="px-8 py-5 text-center text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Max Commit</th>
                      <th className="px-8 py-5 text-center text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 font-bold">Platform Avg</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-[#252525]">
                    {reportData.local_stats.engagement.map((eng, i) => (
                      <tr key={i}>
                        <td className="px-8 py-6">
                          {eng.local_role === 'Admin' ? (
                            <span className="px-3 py-1 rounded-lg bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 text-xs font-black tracking-widest uppercase">Admin</span>
                          ) : (
                            <span className="px-3 py-1 rounded-lg bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 text-xs font-black tracking-widest uppercase">Member</span>
                          )}
                        </td>
                        <td className="px-8 py-6 text-center font-bold text-gray-900 dark:text-white">{eng.people_count}</td>
                        <td className="px-8 py-6 text-center font-mono text-sm">{eng.min_groups_joined}</td>
                        <td className="px-8 py-6 text-center font-mono text-sm">{eng.max_groups_joined}</td>
                        <td className="px-8 py-6 text-center">
                           <span className="font-mono text-lg font-black text-emerald-600 dark:text-emerald-400">
                              {eng.avg_groups_joined.toFixed(1)}
                           </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/30 rounded-[2rem] p-8 flex items-center gap-6">
              <div className="w-12 h-12 rounded-2xl bg-white dark:bg-[#1E1E1E] flex items-center justify-center text-blue-600 shadow-sm shrink-0">
                 <Lock size={24} />
              </div>
              <div>
                 <p className="text-blue-900 dark:text-blue-300 font-bold text-lg mb-1">Administrative Lock</p>
                 <p className="text-blue-700 dark:text-blue-400 text-sm font-medium leading-relaxed">
                   Advanced platform engagement metrics and delta analytics are strictly reserved for group administrators.
                 </p>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-gray-100/50 dark:bg-[#161616] p-16 text-center rounded-[3rem] border border-dashed border-gray-300 dark:border-[#333333]">
          <Activity size={64} className="mx-auto text-gray-300 dark:text-gray-700 mb-6" />
          <h3 className="text-2xl font-black text-gray-400 uppercase tracking-widest mb-2">Pending Selection</h3>
          <p className="text-gray-500 max-w-sm mx-auto font-medium leading-relaxed">
            Please target a specific group in the workspace sidebar to initialize localized comparative analytics.
          </p>
        </div>
      )}

      <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/30 rounded-2xl p-6 flex items-start gap-4">
         <Info size={24} className="text-blue-600 shrink-0 mt-1" />
         <p className="text-sm text-blue-800 dark:text-blue-400 leading-relaxed font-medium">
           <strong>How to read this report:</strong> The global distribution identifies the density of groups across categories. Local insights (when available) model the commitment level of your group's roster compared to their other platform memberships.
         </p>
      </div>
    </div>
  );
}
