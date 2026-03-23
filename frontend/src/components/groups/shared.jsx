import { AppCard, FormField } from '../ui';
import { useGroupWorkspace } from './context';

export function GroupSelectionCard({ title = 'Selected Group', description = '' }) {
  const { groups, selectedGroupId, setSelectedGroupId, selectedGroup, selectClassName } = useGroupWorkspace();

  return (
    <AppCard className="max-w-none">
      <h2 className="text-xl font-semibold mb-2">{title}</h2>
      {description ? <p className="text-sm text-[#6C757D] dark:text-[#A0A0A0] mb-4">{description}</p> : null}
      <FormField label="Group" htmlFor="selected-group">
        <select
          id="selected-group"
          className={selectClassName}
          value={selectedGroupId}
          onChange={(event) => setSelectedGroupId(event.target.value)}
        >
          <option value="">Select a group</option>
          {groups.map((group) => (
            <option key={group.group_id} value={group.group_id}>
              {group.name}
            </option>
          ))}
        </select>
      </FormField>
      <p className="mt-3 text-sm text-[#6C757D] dark:text-[#A0A0A0]">
        {selectedGroup ? `${selectedGroup.name} • ${selectedGroup.member_count} members` : 'No group selected.'}
      </p>
    </AppCard>
  );
}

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
