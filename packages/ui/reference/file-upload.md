# FileUpload

Files that are dropped or picked. Render one Item per file that onFileChange reports, with the id of the file.

Page code: `@harpy/ui/page/file-upload`

## Example

```tsx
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
```

## Parts to style

### FileUpload.Root
`[data-scope="file-upload"][data-part="root"]`, a `<div>`
- `data-disabled` = Present when disabled
- `data-readonly` = Present when read-only
- `data-dragging` = Present when in the dragging state

### FileUpload.Label
`[data-scope="file-upload"][data-part="label"]`, a `<label>`
- `data-disabled` = Present when disabled
- `data-invalid` = Present when invalid
- `data-required` = Present when required

### FileUpload.Dropzone
`[data-scope="file-upload"][data-part="dropzone"]`, a `<div>`
- `data-invalid` = Present when invalid
- `data-disabled` = Present when disabled
- `data-readonly` = Present when read-only
- `data-dragging` = Present when in the dragging state

### FileUpload.Trigger
`[data-scope="file-upload"][data-part="trigger"]`, a `<button>`
- `data-disabled` = Present when disabled
- `data-readonly` = Present when read-only
- `data-invalid` = Present when invalid

### FileUpload.ClearTrigger
`[data-scope="file-upload"][data-part="clear-trigger"]`, a `<button>`
- `data-disabled` = Present when disabled
- `data-readonly` = Present when read-only

### FileUpload.ItemGroup
`[data-scope="file-upload"][data-part="item-group"]`, a `<ul>`
- `data-disabled` = Present when disabled
- `data-type` = The type of the item

### FileUpload.Item
`[data-scope="file-upload"][data-part="item"]`, a `<li>`. Props: `id`
- `data-disabled` = Present when disabled
- `data-type` = The type of the item

### FileUpload.ItemPreview
`[data-scope="file-upload"][data-part="item-preview"]`, a `<div>`
- `data-disabled` = Present when disabled
- `data-type` = The type of the item

### FileUpload.ItemPreviewImage
`[data-scope="file-upload"][data-part="item-preview-image"]`, a `<img>`
- `data-disabled` = Present when disabled
- `data-type` = The type of the item

### FileUpload.ItemName
`[data-scope="file-upload"][data-part="item-name"]`, a `<span>`
- `data-disabled` = Present when disabled
- `data-type` = The type of the item

### FileUpload.ItemSizeText
`[data-scope="file-upload"][data-part="item-size-text"]`, a `<span>`
- `data-disabled` = Present when disabled
- `data-type` = The type of the item

### FileUpload.ItemDeleteTrigger
`[data-scope="file-upload"][data-part="item-delete-trigger"]`, a `<button>`
- `data-disabled` = Present when disabled
- `data-readonly` = Present when read-only
- `data-type` = The type of the item

## Props of FileUpload.Root

- `disabled` (`boolean`): Whether the file input is disabled
- `invalid` (`boolean`): Whether the file input is invalid
- `readOnly` (`boolean`): Whether the file input is read-only
- `required` (`boolean`): Whether the file input is required
- `name` (`string`): The name of the underlying file input
- `accept` (`Record<string, string[]> | FileMimeType | FileMimeType[]`): The accept file types
- `maxFiles` (`number`, default 1): The maximum number of files
- `maxFileSize` (`number`, default Infinity): The maximum file size in bytes
- `minFileSize` (`number`, default 0): The minimum file size in bytes
- `allowDrop` (`boolean`, default true): Whether to allow drag and drop in the dropzone element
- `directory` (`boolean`): Whether to accept directories, only works in webkit browsers
- `capture` (`"user" | "environment"`): The default camera to use when capturing media
- `locale` (`string`, default "en-US"): The current locale. Based on the BCP 47 definition.
- `onFileChange` (`(details: { acceptedFiles: FileDetails[]; rejectedFiles: (FileDetails & { errors: string[] })[] }) => void`): Called when files are added or removed. FileDetails is { id: string; name: string; size: number; type: string; url: string }. A feature in the browser reads a file with fetch(url). A feature on the server gets files through a form with enctype="multipart/form-data".
