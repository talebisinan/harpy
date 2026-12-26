import { Skeleton, Stack } from "@harpy/ui";

export default () => (
  <Stack gap="small" aria-busy="true">
    <Skeleton style="width: 40%" />
    <Skeleton />
    <Skeleton style="width: 80%" />
  </Stack>
);
