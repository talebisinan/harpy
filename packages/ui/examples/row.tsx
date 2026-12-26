import { Button, Row, Text } from "@harpy/ui";

export default () => (
  <Row justify="between">
    <Text weight="bold">3 files chosen</Text>
    <Row><Button>Cancel</Button><Button variant="primary">Move</Button></Row>
  </Row>
);
