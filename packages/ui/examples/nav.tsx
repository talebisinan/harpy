import { Badge, Nav } from "@harpy/ui";

export default () => (
  <Nav.Root aria-label="Mail">
    <Nav.Item href="#nav" icon="bell" aria-current="page">Inbox <Badge tone="accent">3</Badge></Nav.Item>
    <Nav.Item href="#nav" icon="send">Sent</Nav.Item>
    <Nav.Heading>Folders</Nav.Heading>
    <Nav.Item href="#nav" icon="folder">Invoices</Nav.Item>
    <Nav.Item href="#nav" icon="folder">Trips</Nav.Item>
  </Nav.Root>
);
