import { Card, Grid } from "@harpy/ui";

const CITIES = ["Bergen", "Cork", "Gdansk", "Kiel", "Porto"];

export default () => (
  <Grid columns="narrow" gap="small">
    {CITIES.map(city => <Card>{city}</Card>)}
  </Grid>
);
