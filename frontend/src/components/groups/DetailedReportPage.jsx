import { useEffect, useState } from 'react';
import { Lock, BarChart3, Users, Network, TrendingUp } from 'lucide-react';
import { AppCard } from '../ui';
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
    return <div className="text-sm text-[#6C757D] animate-pulse p-4">Aggregating complex reports...</div>;
  }

  // Handle strictly restricted access if user isn't an admin natively
  if (error && error.includes('Access Denied')) {
    return (
      <AppCard className="max-w-none flex flex-col items-center justify-center p-12 text-center border-dashed border-2">
        <div className="h-16 w-16 mb-4 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center text-red-500">
          <Lock size={32} />
        </div>
        <h2 className="text-xl font-bold mb-2">Restricted Area</h2>
        <p className="text-[#6C757D] dark:text-[#A0A0A0] max-w-md">
          {error}
        </p>
      </AppCard>
    );
  }

  if (error) {
    return <div className="text-red-500 p-4 font-semibold">Error: {error}</div>;
  }

  if (!reportData) return null;

  return (
    <div className="space-y-6">
      {/* GLOBAL REPORT: Category Distribution */}
      <AppCard className="max-w-none">
        <div className="flex items-center gap-2 mb-6">
          <Network className="text-blue-500" />
          <h2 className="text-xl font-semibold">Platform Category Distribution</h2>
        </div>
        <p className="text-sm text-[#6C757D] mb-4">
          A high-level analytics aggregation modeling category sizing minimums, maximums, and distributions.
        </p>
        
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase bg-[#F8F9FA] dark:bg-[#1A1A1A] text-[#6C757D] dark:text-[#A0A0A0]">
              <tr>
                <th className="px-4 py-3 rounded-tl-lg text-left">Category</th>
                <th className="px-4 py-3 text-center">Total Groups</th>
                <th className="px-4 py-3 text-center">Min Size</th>
                <th className="px-4 py-3 text-center">Max Size</th>
                <th className="px-4 py-3 text-center rounded-tr-lg">Avg Size</th>
              </tr>
            </thead>
            <tbody>
              {reportData.global_stats.map((stat, i) => (
                <tr key={i} className="border-b border-[#CED4DA]/40 dark:border-[#333333]/40 hover:bg-[#F8F9FA]/50 dark:hover:bg-[#121212]/50 transition-colors">
                  <td className="px-4 py-4 font-medium text-[#212529] dark:text-[#E0E0E0]">
                    {stat.category}
                  </td>
                  <td className="px-4 py-4 text-center">
                    <span className="inline-flex items-center justify-center bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 font-bold px-2 py-0.5 rounded-md min-w-[2.5rem]">
                      {stat.num_groups}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-center font-mono">{stat.min_members}</td>
                  <td className="px-4 py-4 text-center font-mono">{stat.max_members}</td>
                  <td className="px-4 py-4 text-center font-mono">{stat.avg_members.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AppCard>

      {/* LOCAL REPORT: For specific selected group */}
      {reportData.local_stats ? (
        <AppCard className="max-w-none">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="text-indigo-500" />
            <h2 className="text-xl font-semibold">Local Group Insight: {reportData.local_stats.basic_info.name}</h2>
          </div>
          
          <div className="grid sm:grid-cols-3 gap-4 mb-8">
            <div className="p-4 rounded-xl bg-[#F8F9FA] dark:bg-[#121212]/50 border border-[#CED4DA]/40 dark:border-[#333333]/40">
              <p className="text-xs font-semibold text-[#6C757D] uppercase tracking-wider mb-1">Category</p>
              <p className="text-lg font-medium">{reportData.local_stats.basic_info.category}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#F8F9FA] dark:bg-[#121212]/50 border border-[#CED4DA]/40 dark:border-[#333333]/40">
              <p className="text-xs font-semibold text-[#6C757D] uppercase tracking-wider mb-1">Total Members</p>
              <p className="text-lg font-medium">{reportData.local_stats.basic_info.total_size}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#F8F9FA] dark:bg-[#121212]/50 border border-[#CED4DA]/40 dark:border-[#333333]/40">
              <p className="text-xs font-semibold text-[#6C757D] uppercase tracking-wider mb-1">Your Status</p>
              <p className={`text-lg font-medium ${reportData.local_stats.is_admin ? 'text-amber-500' : 'text-blue-500'}`}>
                {reportData.local_stats.is_admin ? 'Group Admin' : reportData.local_stats.is_member ? 'Member' : 'Not Joined'}
              </p>
            </div>
          </div>
          
          {reportData.local_stats.basic_info.description && (
             <div className="mb-8">
               <p className="text-sm font-semibold text-[#6C757D] uppercase tracking-wider mb-2">Description</p>
               <p className="text-[#212529] dark:text-[#E0E0E0]">{reportData.local_stats.basic_info.description}</p>
             </div>
          )}

          {/* Engagement Profile - Only runs if Admin */}
          {reportData.local_stats.is_admin ? (
            <div className="mt-8 pt-6 border-t border-[#CED4DA]/40 dark:border-[#333333]/40">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="text-emerald-500" />
                <h3 className="text-lg font-semibold">Member Platform Engagement Profile</h3>
              </div>
              <p className="text-sm text-[#6C757D] mb-4">
                Cross-platform analytics evaluating how active this group's members are in other communities.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase bg-[#F8F9FA] dark:bg-[#1A1A1A] text-[#6C757D] dark:text-[#A0A0A0]">
                    <tr>
                      <th className="px-4 py-3 rounded-tl-lg border-b-2 border-[#CED4DA]/40">Local Role</th>
                      <th className="px-4 py-3 border-b-2 border-[#CED4DA]/40">Role Size</th>
                      <th className="px-4 py-3 text-center border-b-2 border-[#CED4DA]/40">Lowest Member Commitment</th>
                      <th className="px-4 py-3 text-center border-b-2 border-[#CED4DA]/40">Highest Member Commitment</th>
                      <th className="px-4 py-3 text-center rounded-tr-lg border-b-2 border-[#CED4DA]/40">Avg Server Commits</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.local_stats.engagement.map((eng, i) => (
                      <tr key={i} className="hover:bg-[#F8F9FA]/50 dark:hover:bg-[#121212]/50 transition-colors">
                        <td className="px-4 py-4 font-medium">
                          {eng.local_role === 'Admin' ? (
                            <span className="text-amber-600 dark:text-amber-500">Administrators</span>
                          ) : (
                            <span className="text-blue-600 dark:text-blue-400">Members</span>
                          )}
                        </td>
                        <td className="px-4 py-4">{eng.people_count}</td>
                        <td className="px-4 py-4 text-center font-mono">
                          {eng.min_groups_joined} <span className="text-xs text-[#6C757D]">groups</span>
                        </td>
                        <td className="px-4 py-4 text-center font-mono">
                          {eng.max_groups_joined} <span className="text-xs text-[#6C757D]">groups</span>
                        </td>
                        <td className="px-4 py-4 text-center font-mono font-bold">
                          {eng.avg_groups_joined.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="mt-6 p-4 rounded-xl border border-blue-200 bg-blue-50 dark:bg-blue-900/10 dark:border-blue-900/30 text-blue-800 dark:text-blue-300 text-sm flex items-center gap-2">
              <Lock size={16} />
              <span>Full engagement metrics and platform analytics are restricted to Local Administrators of this group.</span>
            </div>
          )}
        </AppCard>
      ) : (
        <AppCard className="max-w-none text-center p-8 bg-dashed border border-dashed text-[#6C757D]">
          Select a group from the top navigation to view its localized performance report.
        </AppCard>
      )}
    </div>
  );
}
