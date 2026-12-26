import { createState, defineFeature, VirtualList } from "@harpy/harpy";

export const Start = defineFeature("start").route("/")
  .render(({ navigate }) => (
    <>
      <h1>Start</h1>
      <button onClick={() => navigate("/find?for=x#end")}>Go</button>
    </>
  ));
export const Task = defineFeature("task").route("/tasks/:id").render(({ params }) => {
  const clicks = createState(0);
  return <><h1>Task {params().id}</h1><button onClick={() => clicks.update(n => n + 1)}>{clicks}</button></>;
});
export const NewTask = defineFeature("new-task").route("/tasks/new").render(() => <h1>New task</h1>);

const lines = Array.from({ length: 5_000 }, (_, index) => `Line ${index}`);
/** Long enough that its rows arrive in several steps. */
export const Long = defineFeature("long").route("/long").render(() => (
  <>
    <h1>Long</h1>
    <VirtualList each={lines}>{line => <p><a href={`/tasks/${line()}`}>{line()}</a></p>}</VirtualList>
  </>
));
