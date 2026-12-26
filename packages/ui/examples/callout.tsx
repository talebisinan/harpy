import { Button, Callout, InputGroup, Text } from "@harpy/ui";

export default () => (
  <>
    <Callout icon="info">The office is closed on Friday.</Callout>
    <Callout tone="danger" icon="alert">The last backup did not work.</Callout>
    <Callout tone="warning">
      <Text size="large" weight="medium">Nobody was home. When should we come back?</Text>
      <InputGroup>
        <input aria-label="Your answer" placeholder="For example: Friday after 5 pm" />
        <Button variant="primary">Send</Button>
      </InputGroup>
    </Callout>
  </>
);
