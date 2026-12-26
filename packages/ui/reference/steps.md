# Steps

A task in several steps. The first has index 0. Content with an index after the last step shows when all are done.

Page code: `@harpy/ui/page/steps`

## Example

```tsx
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
```

## Parts to style

### Steps.Root
`[data-scope="steps"][data-part="root"]`, a `<div>`
- `data-orientation` = The orientation of the steps
- `--percent` : The percent value for the Root

### Steps.List
`[data-scope="steps"][data-part="list"]`, a `<div>`
- `data-orientation` = The orientation of the list

### Steps.Item
`[data-scope="steps"][data-part="item"]`, a `<div>`. Props: `index`
- `data-orientation` = The orientation of the item
- `data-skippable`
- `data-current` = Present when the step is the current one
- `data-complete` = Present when the step is done
- `data-incomplete` = Present when the step is still to come

### Steps.Trigger
`[data-scope="steps"][data-part="trigger"]`, a `<button>`
- `data-state` = "open" or "closed"
- `data-orientation` = The orientation of the trigger
- `data-complete` = Present when the trigger value is complete
- `data-current` = Present when current
- `data-incomplete`

### Steps.Indicator
`[data-scope="steps"][data-part="indicator"]`, a `<span>`
- `data-complete` = Present when the indicator value is complete
- `data-current` = Present when current
- `data-incomplete`

### Steps.Separator
`[data-scope="steps"][data-part="separator"]`, a `<div>`
- `data-orientation` = The orientation of the separator
- `data-complete` = Present when the separator value is complete
- `data-current` = Present when current
- `data-incomplete`

### Steps.Content
`[data-scope="steps"][data-part="content"]`, a `<div>`. Props: `index`
- `data-state` = "open" or "closed"
- `data-orientation` = The orientation of the content

### Steps.Progress
`[data-scope="steps"][data-part="progress"]`, a `<div>`
- `data-complete` = Present when the progress value is complete

### Steps.PrevTrigger
`[data-scope="steps"][data-part="prev-trigger"]`, a `<button>`

### Steps.NextTrigger
`[data-scope="steps"][data-part="next-trigger"]`, a `<button>`

## Props of Steps.Root

- `step` (`number`): The controlled value of the stepper
- `count` (`number`): The total number of steps
- `linear` (`boolean`): If `true`, the stepper requires the user to complete the steps in order
- `orientation` (`"horizontal" | "vertical"`, default "horizontal"): The orientation of the stepper
- `onStepChange` (`((details: { step: number }) => void)`): Callback to be called when the value changes
- `onStepComplete` (`VoidFunction`): Callback to be called when a step is completed
