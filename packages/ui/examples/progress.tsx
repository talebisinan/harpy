import { Progress } from "@harpy/ui";

export default () => (
  <Progress.Root value={40}>
    <Progress.Label>Upload</Progress.Label>
    <Progress.ValueText />
    <Progress.Track><Progress.Range /></Progress.Track>
  </Progress.Root>
);
