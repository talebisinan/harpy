import { Row, Steps } from "@harpy/ui";

const STEPS = ["Address", "Payment"];

export default () => (
  <Steps.Root>
    <Steps.List>
      {STEPS.map((name, index) => (
        <Steps.Item index={index}>
          <Steps.Trigger><Steps.Indicator>{index + 1}</Steps.Indicator> {name}</Steps.Trigger>
          <Steps.Separator />
        </Steps.Item>
      ))}
    </Steps.List>
    <Steps.Content index={0}>Where shall we send it?</Steps.Content>
    <Steps.Content index={1}>How do you want to pay?</Steps.Content>
    <Steps.Content index={2}>Thank you for your order.</Steps.Content>
    <Row>
      <Steps.PrevTrigger>Back</Steps.PrevTrigger>
      <Steps.NextTrigger data-variant="primary">Continue</Steps.NextTrigger>
    </Row>
  </Steps.Root>
);
