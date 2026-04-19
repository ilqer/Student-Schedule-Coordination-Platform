import { AppCard, FormField, PrimaryButton, TextInput } from '../ui';
import { useGroupWorkspace } from './context';

export function CreateGroupPage() {
  const { createForm, updateCreateForm, handleCreateGroup, selectClassName } = useGroupWorkspace();

  return (
    <AppCard className="max-w-none">
      <h2 className="text-xl font-semibold mb-4">Create Group</h2>
      <form className="space-y-4" onSubmit={handleCreateGroup}>
        <FormField label="Group Name" htmlFor="group-name">
          <TextInput
            id="group-name"
            value={createForm.name}
            onChange={(event) => updateCreateForm('name', event.target.value)}
          />
        </FormField>

        <FormField label="Category" htmlFor="group-category">
          <TextInput
            id="group-category"
            value={createForm.category}
            onChange={(event) => updateCreateForm('category', event.target.value)}
            placeholder="Study, Project, Club"
          />
        </FormField>

        <FormField label="Description" htmlFor="group-description">
          <textarea
            id="group-description"
            className={selectClassName}
            rows={3}
            value={createForm.description}
            onChange={(event) => updateCreateForm('description', event.target.value)}
            placeholder="What is this group for?"
          />
        </FormField>

        <PrimaryButton type="submit">Create Group</PrimaryButton>
      </form>
    </AppCard>
  );
}
