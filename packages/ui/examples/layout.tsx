import { Button, Layout, Nav, Text } from "@harpy/ui";

export default () => (
  <Layout.Root>
    <Layout.Sidebar>
      <Nav.Root aria-label="Example">
        <Nav.Item href="#layout" aria-current="page">Trips</Nav.Item>
        <Nav.Item href="#layout">People</Nav.Item>
      </Nav.Root>
    </Layout.Sidebar>
    <Layout.Main as="div">
      <h2>Trips</h2>
      <Text tone="muted">Nothing planned yet.</Text>
      <Button variant="primary" style="align-self: start">Plan a trip</Button>
    </Layout.Main>
  </Layout.Root>
);
