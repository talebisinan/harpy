import { createState, For } from "@harpy/harpy";
import { Toast } from "@harpy/ui";

interface Message {
  id: number;
  text: string;
}

export default () => {
  const messages = createState<readonly Message[]>([]);
  let nextId = 1;
  const show = (text: string) => messages.update(all => [...all, { id: nextId++, text }]);
  const remove = (id: number) => messages.update(all => all.filter(message => message.id !== id));
  return (
    <>
      <button type="button" onClick={() => show("Your changes are saved.")}>Save</button>
      <Toast.Region>
        <For each={messages} key={message => message.id}>
          {message => (
            <Toast.Root duration={4000} onOpenChange={() => remove(message().id)}>
              <Toast.Title>Saved</Toast.Title>
              <Toast.Description>{() => message().text}</Toast.Description>
              <Toast.CloseTrigger aria-label="Close" />
            </Toast.Root>
          )}
        </For>
      </Toast.Region>
    </>
  );
};
