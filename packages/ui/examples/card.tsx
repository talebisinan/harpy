import { createState } from "@harpy/harpy";
import { Card, Grid, Text } from "@harpy/ui";

const PLANS = [
  { id: "small", name: "Small", what: "For one person" },
  { id: "team", name: "Team", what: "For up to 20 people" },
];

export default () => {
  const chosen = createState("team");
  return (
    <>
      <Grid columns="narrow">
        {PLANS.map(({ id, name, what }) => (
          <Card as="button" type="button" aria-pressed={() => chosen() === id} onClick={() => chosen.set(id)}>
            <Text weight="bold">{name}</Text>
            <Text tone="muted">{what}</Text>
          </Card>
        ))}
      </Grid>
      <Card variant="panel">
        <h2>A panel</h2>
        <p>It holds other cards and forms.</p>
        <Card variant="flat">A flat card lies in it without a shadow.</Card>
      </Card>
    </>
  );
};
