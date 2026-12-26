import { Card, Switch } from "@harpy/ui";

const TOPICS = ["Comments", "Mentions", "New people", "Payments", "News", "Tips"];

/** It scrolls once it is higher than its `max-height`. */
export default () => (
  <Card variant="panel" scroll style="max-height: 14rem" tabindex={0} role="region" aria-label="What to tell you about">
    {TOPICS.map(topic => (
      <Switch.Root checked data-variant="row">
        <Switch.Control><Switch.Thumb /></Switch.Control>
        <Switch.Label>{topic}</Switch.Label>
      </Switch.Root>
    ))}
  </Card>
);
