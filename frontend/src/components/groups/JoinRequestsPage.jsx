import { UserCheck, ArrowRight, Info } from 'lucide-react';
import { Link } from 'react-router-dom';

export function JoinRequestsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Join Requests</h1>
        <p className="text-gray-500 dark:text-gray-400">Manage incoming membership applications.</p>
      </div>

      <div className="bg-white dark:bg-[#1E1E1E] rounded-[2.5rem] border border-gray-200 dark:border-[#333333] p-12 text-center flex flex-col items-center gap-6 shadow-sm">
        <div className="h-24 w-24 rounded-[2rem] bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center text-blue-600 dark:text-blue-400 shadow-inner">
          <UserCheck size={48} />
        </div>
        
        <div className="space-y-2 max-w-md">
           <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Unified Administration</h2>
           <p className="text-gray-500 dark:text-gray-400 leading-relaxed">
             We've merged **Join Requests** with the **Member Management** dashboard to provide a more streamlined administrative experience.
           </p>
        </div>

        <Link
          to="/member-management"
          className="group flex items-center gap-2 px-8 py-3.5 bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-black uppercase tracking-widest rounded-2xl hover:opacity-90 transition-all shadow-xl shadow-gray-900/20 dark:shadow-white/5"
        >
          Go to Management
          <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>

      <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/30 rounded-2xl p-4 flex items-start gap-3">
         <Info size={18} className="text-blue-600 shrink-0 mt-0.5" />
         <p className="text-xs text-blue-800 dark:text-blue-400 leading-relaxed font-medium">
           Only group administrators can view and process membership requests. Ensure you have selected an administrative group from the sidebar.
         </p>
      </div>
    </div>
  );
}
