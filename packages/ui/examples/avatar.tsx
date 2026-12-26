import { Avatar } from "@harpy/ui";

export default () => (
  <Avatar.Root>
    <Avatar.Image src="/ada.jpg" alt="Ada Lovelace" />
    <Avatar.Fallback>AL</Avatar.Fallback>
  </Avatar.Root>
);
