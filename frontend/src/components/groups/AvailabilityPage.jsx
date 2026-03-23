import { AppCard, FormField, PrimaryButton, TextInput } from '../ui';
import { useGroupWorkspace } from './context';
import { AvailabilityResultsTable, GroupSelectionCard } from './shared';

export function AvailabilityPage() {
  const { DAY_OPTIONS, availabilityForm, updateAvailabilityForm, handleLoadAvailability, availabilityRows, selectClassName } =
    useGroupWorkspace();

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-2 gap-6">
        <GroupSelectionCard title="Collective Availability" />

        <AppCard className="max-w-none">
          <h2 className="text-xl font-semibold mb-4">Filters</h2>
          <form className="grid sm:grid-cols-2 gap-3" onSubmit={handleLoadAvailability}>
            <FormField label="Day" htmlFor="availability-day">
              <select
                id="availability-day"
                className={selectClassName}
                value={availabilityForm.day}
                onChange={(event) => updateAvailabilityForm('day', event.target.value)}
              >
                {DAY_OPTIONS.map((day) => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Slot Minutes" htmlFor="availability-slot-minutes">
              <TextInput
                id="availability-slot-minutes"
                value={availabilityForm.slotMinutes}
                onChange={(event) => updateAvailabilityForm('slotMinutes', event.target.value)}
              />
            </FormField>
            <FormField label="Start Time" htmlFor="availability-start-time">
              <TextInput
                id="availability-start-time"
                type="time"
                value={availabilityForm.startTime}
                onChange={(event) => updateAvailabilityForm('startTime', event.target.value)}
              />
            </FormField>
            <FormField label="End Time" htmlFor="availability-end-time">
              <TextInput
                id="availability-end-time"
                type="time"
                value={availabilityForm.endTime}
                onChange={(event) => updateAvailabilityForm('endTime', event.target.value)}
              />
            </FormField>
            <div className="sm:col-span-2">
              <PrimaryButton type="submit">Calculate Availability</PrimaryButton>
            </div>
          </form>
        </AppCard>
      </div>

      <AppCard className="max-w-none">
        <h2 className="text-xl font-semibold mb-4">Results</h2>
        <AvailabilityResultsTable rows={availabilityRows} />
      </AppCard>
    </div>
  );
}
