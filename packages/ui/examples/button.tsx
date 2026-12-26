import { createState } from "@harpy/harpy";
import { Button, Row } from "@harpy/ui";

export default () => {
  const isSaving = createState(false);
  return (
    <>
      <Row>
        <Button variant="primary" busy={isSaving} onClick={() => isSaving.set(true)}>{() => (isSaving() ? "Saving" : "Save")}</Button>
        <Button>Discard</Button>
        <Button variant="quiet" icon="undo">Undo</Button>
        <Button variant="link">Learn more</Button>
        <Button icon="more" aria-label="More" />
        <Button disabled>Not now</Button>
      </Row>
      <Row>
        <Button tone="danger" icon="trash">Delete</Button>
        <Button tone="danger" variant="primary">Delete for good</Button>
        <Button size="small">Small</Button>
        <Button size="large">Large</Button>
        <Button as="a" href="#button">A link</Button>
      </Row>
    </>
  );
};
