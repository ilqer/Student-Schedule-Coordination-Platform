import { PlusCircle, Info } from 'lucide-react';
import { useGroupWorkspace } from './context';

export function CreateGroupPage() {
  const { createForm, updateCreateForm, handleCreateGroup } = useGroupWorkspace();

  return (
    <div className="space-y-6 flex flex-col items-center">
      <div className="flex flex-col gap-2 w-full max-w-2xl text-left">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Create New Group</h1>
        <p className="text-gray-500 dark:text-gray-400">
          Form a new collective for study sessions, project teams, or social circles.
        </p>
      </div>

      <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl border border-gray-200 dark:border-[#333333] p-8 shadow-sm w-full max-w-2xl">
        <form className="space-y-6" onSubmit={handleCreateGroup}>
          <div>
            <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-2 uppercase tracking-widest px-1">Group Name</label>
            <input
              type="text"
              id="group-name"
              value={createForm.name}
              onChange={(event) => updateCreateForm('name', event.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm"
              placeholder="e.g. CS353 Project Team"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-2 uppercase tracking-widest px-1">Category</label>
            <input
              type="text"
              id="group-category"
              value={createForm.category}
              onChange={(event) => updateCreateForm('category', event.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm"
              placeholder="e.g. Study, Project, Club"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-2 uppercase tracking-widest px-1">Description</label>
            <textarea
              id="group-description"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-[#333333] bg-white dark:bg-[#2C2C2C] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm min-h-32"
              rows={4}
              value={createForm.description}
              onChange={(event) => updateCreateForm('description', event.target.value)}
              placeholder="What is this group for? Provide details for potential members."
              required
            />
          </div>

          <div className="pt-4 border-t border-gray-100 dark:border-[#333333]">
             <button 
               type="submit" 
               className="flex items-center justify-center gap-2 w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-blue-500/20 transition-all"
             >
               <PlusCircle size={20} />
               Establish Group
             </button>
          </div>
        </form>
      </div>

      <div className="max-w-2xl bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/30 rounded-2xl p-4 flex items-start gap-3">
         <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
         <p className="text-xs text-blue-800 dark:text-blue-400 leading-relaxed font-medium">
           As the creator of this group, you will automatically be assigned as the **Administrator**. You will have the authority to manage membership requests and group settings.
         </p>
      </div>
    </div>
  );
}
