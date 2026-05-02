import { useState } from "react";
import { User, Mail } from "lucide-react";
import { useGroupWorkspace } from './context';

export function AccountSettingsPage() {
  const { studentId } = useGroupWorkspace();
  const [email] = useState(sessionStorage.getItem('student_email') || "student@ug.bilkent.edu.tr");

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Account Settings</h1>

      <div className="max-w-2xl">
        {/* Profile Information */}
        <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl border border-gray-200 dark:border-[#333333] p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
              <User className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Profile Information</h2>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 uppercase tracking-widest text-[10px]">Student ID</label>
              <input
                type="text"
                value={studentId}
                disabled
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#333333] bg-gray-50 dark:bg-[#2C2C2C] text-gray-500 dark:text-gray-400 cursor-not-allowed font-mono"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 uppercase tracking-widest text-[10px]">Full Name</label>
              <input
                type="text"
                value={sessionStorage.getItem('student_name') || "Unknown Student"}
                disabled
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#333333] bg-gray-50 dark:bg-[#2C2C2C] text-gray-500 dark:text-gray-400 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 uppercase tracking-widest text-[10px]">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="email"
                  value={email}
                  readOnly
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#333333] bg-gray-50 dark:bg-[#2C2C2C] text-gray-500 dark:text-gray-400 cursor-not-allowed"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
