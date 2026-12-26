import { Row, Spinner, Text } from "@harpy/ui";

export default () => (
  <Row gap="medium">
    <Spinner size="small" /> <Spinner /> <Spinner size="large" />
    <Text tone="muted">Loading your files</Text>
  </Row>
);
