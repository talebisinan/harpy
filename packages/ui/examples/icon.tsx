import { Icon, Row, Text } from "@harpy/ui";

export default () => (
  <Row gap="large">
    <Icon icon="folder" size="large" />
    <Text><Icon icon="calendar" /> 24 December</Text>
    <Text tone="muted"><Icon icon="users" /> 4 people</Text>
    <Icon icon="star" tone="accent" size="large" role="img" aria-label="Favorite" aria-hidden={undefined} />
  </Row>
);
