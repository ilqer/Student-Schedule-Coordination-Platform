# UI Primitives

Use these components for new pages so styling stays consistent across the project.

## Available primitives

- `PageSurface`: shared app background/text shell.
- `CenteredPage`: full-height center alignment for auth-like pages.
- `AppCard`: standard card container.
- `FormField`: label + field spacing wrapper.
- `TextInput`: shared input colors/borders/focus states.
- `PrimaryButton`: standard primary action button.
- `IconButton`: standard icon action button.

## Example

```jsx
import { AppCard, CenteredPage, FormField, PrimaryButton, TextInput } from './ui';

export function ExampleScreen() {
  return (
    <CenteredPage>
      <AppCard>
        <form className="space-y-4">
          <FormField label="Title" htmlFor="title">
            <TextInput id="title" placeholder="Enter title" />
          </FormField>
          <PrimaryButton type="submit">Save</PrimaryButton>
        </form>
      </AppCard>
    </CenteredPage>
  );
}
```

