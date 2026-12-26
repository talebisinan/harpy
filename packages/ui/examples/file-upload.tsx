import { createState, For } from "@harpy/harpy";
import { FileUpload, type FileDetails, type RejectedFileDetails } from "@harpy/ui";

export default () => {
  const files = createState<FileDetails[]>([]);
  const rejected = createState<RejectedFileDetails[]>([]);
  return (
    <>
      <FileUpload.Root
        name="photos" accept="image/png" maxFiles={3} maxFileSize={1_000_000}
        onFileChange={details => {
          files.set(details.acceptedFiles);
          rejected.set(details.rejectedFiles);
        }}
      >
        <FileUpload.Label>Photos</FileUpload.Label>
        <FileUpload.Dropzone>Drop photos here</FileUpload.Dropzone>
        <FileUpload.Trigger>Choose photos</FileUpload.Trigger>
        <FileUpload.ItemGroup>
          <For each={files} key={({ id }) => id}>
            {file => (
              <FileUpload.Item id={file().id}>
                <FileUpload.ItemPreviewImage width={48} />
                <FileUpload.ItemName /> <FileUpload.ItemSizeText />
                <FileUpload.ItemDeleteTrigger>Remove</FileUpload.ItemDeleteTrigger>
              </FileUpload.Item>
            )}
          </For>
        </FileUpload.ItemGroup>
      </FileUpload.Root>
      <output>{() => rejected().map(({ name, errors }) => `${name}: ${errors.join()}`).join(", ")}</output>
    </>
  );
};
