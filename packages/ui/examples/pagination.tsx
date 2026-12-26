import { createState } from "@harpy/harpy";
import { Pagination } from "@harpy/ui";

export default () => {
  const page = createState(1);
  return (
    <>
      <Pagination.Root aria-label="Results" count={200} pageSize={10} page={page} onPageChange={details => page.set(details.page)}>
        <Pagination.PrevTrigger>Back</Pagination.PrevTrigger>
        <Pagination.List />
        <Pagination.NextTrigger>Next</Pagination.NextTrigger>
      </Pagination.Root>
      <output>Page {page} of 20</output>
    </>
  );
};
