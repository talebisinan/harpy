import { createState, For } from "@harpy/harpy";
import { TagsInput } from "@harpy/ui";

export default () => {
  const tags = createState(["red", "green"]);
  return (
    <TagsInput.Root value={tags} onValueChange={({ value }) => tags.set(value)}>
      <TagsInput.Label>Colors</TagsInput.Label>
      <TagsInput.Control>
        <For each={tags} key={tag => tag}>
          {(tag, index) => (
            <TagsInput.Item index={index} value={tag}>
              <TagsInput.ItemPreview>
                <TagsInput.ItemText>{tag}</TagsInput.ItemText>
                <TagsInput.ItemDeleteTrigger />
              </TagsInput.ItemPreview>
              <TagsInput.ItemInput />
            </TagsInput.Item>
          )}
        </For>
        <TagsInput.Input placeholder="Add a color" />
      </TagsInput.Control>
    </TagsInput.Root>
  );
};
