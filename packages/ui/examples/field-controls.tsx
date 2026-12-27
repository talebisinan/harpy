import { createState, For } from "@harpy/harpy";
import { Button, Combobox, Field, NumberInput, Row, Stack } from "@harpy/ui";

const COUNTRIES = [{ code: "de", name: "Germany" }, { code: "fr", name: "France" }, { code: "no", name: "Norway" }];

/** Other components in a Field and in a form, which gets the code and the plain number instead of what people read. */
export default () => {
  const sent = createState("");
  return (
    <form onSubmit={({ formData }) => sent.set(JSON.stringify(formData))}>
      <Stack gap="medium">
        <Field.Root required>
          <Field.Label>Country</Field.Label>
          <Combobox.Root name="country" formValue="value" openOnClick>
            <Combobox.Control>
              <Combobox.Input placeholder="Type to search" />
              <Combobox.Trigger aria-label="Show countries" />
            </Combobox.Control>
            <Combobox.Positioner>
              <Combobox.Content>
                <For each={COUNTRIES} key={({ code }) => code}>
                  {country => (
                    <Combobox.Item value={country().code}><Combobox.ItemText>{() => country().name}</Combobox.ItemText></Combobox.Item>
                  )}
                </For>
              </Combobox.Content>
            </Combobox.Positioner>
          </Combobox.Root>
          <Field.Description>The form gets a code such as "de".</Field.Description>
        </Field.Root>
        <Field.Root>
          <Field.Label>Budget</Field.Label>
          <NumberInput.Root name="budget" value="1234.5" valueFormat="number" locale="de-DE" formatOptions={{ style: "currency", currency: "EUR" }}>
            <NumberInput.Control>
              <NumberInput.DecrementTrigger /><NumberInput.Input style="width: 7rem" /><NumberInput.IncrementTrigger />
            </NumberInput.Control>
          </NumberInput.Root>
        </Field.Root>
        <Row><Button type="submit" variant="primary">Send</Button><Button type="reset">Start again</Button></Row>
      </Stack>
      <output>{sent}</output>
    </form>
  );
};
