import { useGroupWorkspace } from './context';

export function AvailabilityResultsTable({ rows }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-[#CED4DA]/60 dark:border-[#333333]/60">
      <table className="w-full text-sm">
        <thead className="bg-[#F1F3F5] dark:bg-[#2C2C2C]">
          <tr>
            <th className="text-left px-3 py-2">Interval</th>
            <th className="text-left px-3 py-2">Available</th>
            <th className="text-left px-3 py-2">Conflicts</th>
            <th className="text-left px-3 py-2">Conflict IDs</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.slot_start}-${row.slot_end}`} className="border-t border-[#CED4DA]/40 dark:border-[#333333]/50">
              <td className="px-3 py-2">{row.slot_start}-{row.slot_end}</td>
              <td className="px-3 py-2">{row.available_count} / {row.total_members}</td>
              <td className="px-3 py-2">{row.conflicts_count}</td>
              <td className="px-3 py-2">{(row.conflicting_member_ids || []).join(', ') || '-'}</td>
            </tr>
          ))}
          {rows.length === 0 ? (
            <tr>
              <td className="px-3 py-4 text-[#6C757D]" colSpan={4}>
                Select a group and calculate availability.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
