import { defineFeature, runOn } from "@harpy/harpy";
import { Button, Checkbox, DatePicker, Listbox, Progress, RadioGroup, Slider, Spinner, Switch, Tabs } from "@harpy/ui";
import "@harpy/ui/style.css";

export const Forced = runOn.server(defineFeature("forced")
  .state(null)
  .render(() => (
    <>
      <Checkbox.Root id="checkbox">
        <Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>
        <Checkbox.Label>Terms</Checkbox.Label>
      </Checkbox.Root>
      <RadioGroup.Root id="radio">
        <RadioGroup.Item value="monthly"><RadioGroup.ItemControl /> <RadioGroup.ItemText>Monthly</RadioGroup.ItemText></RadioGroup.Item>
      </RadioGroup.Root>
      <Switch.Root id="switch">
        <Switch.Control><Switch.Thumb /></Switch.Control>
        <Switch.Label>Notifications</Switch.Label>
      </Switch.Root>
      <Listbox.Root id="listbox">
        <Listbox.Content>
          <Listbox.Item value="email">Email</Listbox.Item>
          <Listbox.Item value="phone">Phone</Listbox.Item>
        </Listbox.Content>
      </Listbox.Root>
      <Tabs.Root id="tabs" value="account">
        <Tabs.List>
          <Tabs.Trigger value="account">Account</Tabs.Trigger>
          <Tabs.Trigger value="billing">Billing</Tabs.Trigger>
          <Tabs.Indicator />
        </Tabs.List>
      </Tabs.Root>
      <DatePicker.Root id="day" value={["2026-12-10"]} closeOnSelect={false}>
        <DatePicker.Control><DatePicker.Trigger>Choose a day</DatePicker.Trigger></DatePicker.Control>
        <DatePicker.Positioner><DatePicker.Content><DatePicker.Table /></DatePicker.Content></DatePicker.Positioner>
      </DatePicker.Root>
      <Slider.Root id="slider" value={[30]}>
        <Slider.Control><Slider.Track><Slider.Range /></Slider.Track><Slider.Thumb index={0} /></Slider.Control>
      </Slider.Root>
      <Progress.Root id="progress" value={40}>
        <Progress.Track><Progress.Range /></Progress.Track>
      </Progress.Root>
      <div id="spinner"><Spinner /></div>
      <div id="busy"><Button busy>Save</Button></div>
      <div id="busy-primary"><Button busy variant="primary" icon="check">Save</Button></div>
      <div id="busy-disabled"><Button busy disabled icon="check">Save</Button></div>
    </>
  )));
