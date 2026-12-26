import { Badge, Row } from "@harpy/ui";

export default () => (
  <>
    <Row>
      <Badge>Draft</Badge>
      <Badge tone="accent">New</Badge>
      <Badge tone="success" icon="check">Paid</Badge>
      <Badge tone="warning" icon="alert">Late</Badge>
      <Badge tone="danger" icon="close">Failed</Badge>
    </Row>
    <Row>
      <Badge variant="solid" tone="accent" busy>Sending</Badge>
      <Badge variant="solid" tone="warning" icon="alert">Unpaid</Badge>
      <Badge variant="solid" tone="danger">3</Badge>
    </Row>
    <Row gap="large">
      <Badge variant="plain" icon="check">Delivered</Badge>
      <Badge variant="plain" tone="accent" busy>Sending</Badge>
      <Badge variant="plain" icon="pause">On hold</Badge>
      <Badge variant="plain" icon="ring">New</Badge>
    </Row>
  </>
);
