import { createState } from "@harpy/harpy";
import { Card, Layout, Stack, Text } from "@harpy/ui";

const PEOPLE = [
  { id: "ada", name: "Ada", what: "Plays the piano" },
  { id: "grace", name: "Grace", what: "Plays the drums" },
];

/** A page with details of its own, for the `Layout.Main` of an app. On a narrow screen they cover it once somebody is picked. */
export default () => {
  const picked = createState<string | null>(null);
  const person = () => PEOPLE.find(({ id }) => id === picked()) ?? PEOPLE[0]!;
  return (
    <Layout.Root>
      <Layout.Main as="div">
        <Stack>
          {PEOPLE.map(({ id, name }) => (
            <Card as="button" type="button" aria-pressed={() => person().id === id} onClick={() => picked.set(id)}>{name}</Card>
          ))}
        </Stack>
      </Layout.Main>
      <Layout.Aside aria-label="Details" state={() => (picked() === null ? "closed" : "open")}>
        <Layout.Back as="button" type="button" icon="arrow-left" onClick={() => picked.set(null)}>All people</Layout.Back>
        <Card variant="panel">
          <h3>{() => person().name}</h3>
          <Text tone="muted">{() => person().what}</Text>
        </Card>
      </Layout.Aside>
    </Layout.Root>
  );
};
