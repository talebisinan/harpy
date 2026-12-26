import { Button, Icon, InputGroup } from "@harpy/ui";

export default () => (
  <>
    <InputGroup>
      <Icon icon="search" />
      <input type="search" aria-label="Search" placeholder="Search" />
    </InputGroup>
    <InputGroup>
      <textarea aria-label="Message" placeholder="Write a message" rows={1} style="min-height: 0" />
      <Button variant="primary" icon="send" aria-label="Send" />
    </InputGroup>
  </>
);
