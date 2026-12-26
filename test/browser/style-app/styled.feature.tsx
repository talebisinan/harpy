import { createState, defineFeature, runOn } from "@harpy/harpy";
import { Button, Card, Dialog, Field, InputGroup, Meter } from "@harpy/ui";
import "@harpy/ui/style.css";
import "./theme.css";

export const Styled = runOn.server(defineFeature("styled")
  .state(null)
  .render(() => {
    const isBusy = createState(false);
    return (
      <>
        <Button id="save" variant="primary" class="own" busy={isBusy} onClick={() => isBusy.set(!isBusy())}>Save</Button>
        <Button id="link" as="a" href="#x" icon="arrow-right">Next</Button>
        <Card id="light" style="color-scheme: light">Light</Card>
        <Card id="dark" style="color-scheme: dark">Dark</Card>
        <Meter.Root aria-label="1 of 4"><Meter.Segment id="part" value={1} /><Meter.Segment value={3} tone="neutral" /></Meter.Root>
        <InputGroup><textarea id="grouped-text" aria-label="Message" /><Button>Send</Button></InputGroup>
        <Field.Root>
          <Field.Label>Notes</Field.Label>
          <Field.Control as="textarea" id="field-text" />
        </Field.Root>
        <Dialog.Root>
          <Dialog.Trigger as={Button} data-tone="danger">Delete</Dialog.Trigger>
          <Dialog.Positioner><Dialog.Content><Dialog.Title>Sure?</Dialog.Title></Dialog.Content></Dialog.Positioner>
        </Dialog.Root>
      </>
    );
  }));
