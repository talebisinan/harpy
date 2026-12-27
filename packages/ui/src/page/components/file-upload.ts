import { connect, machine, type FileRejection } from "@zag-js/file-upload";
import { fileUpload as definition } from "../../definitions.ts";
import type { Api, PartContext, Props } from "../behavior.ts";
import { defineHost } from "../host.ts";
import type { FileDetails, RejectedFileDetails } from "../../zag-props.ts";

/** Files stay on the page. The feature gets their details and says by id which one it means. */
const detailsOf = new WeakMap<File, FileDetails>();
let nextFile = 1;

function describe(file: File): FileDetails {
  const known = detailsOf.get(file);
  if (known !== undefined) return known;
  const { name, size, type } = file;
  const details = { id: `file-${nextFile++}`, name, size, type, url: URL.createObjectURL(file) };
  detailsOf.set(file, details);
  return details;
}

const describeRejection = ({ file, errors }: FileRejection): RejectedFileDetails => ({ ...describe(file), errors });

interface Entry {
  readonly file: File;
  readonly type: "accepted" | "rejected";
}

function findEntry({ api, item }: PartContext): Entry | undefined {
  return entriesOf(api).find(({ file }) => describe(file).id === item["id"]);
}

const entriesOf = (api: Api): Entry[] => [
  ...(api["acceptedFiles"] as File[]).map(file => ({ file, type: "accepted" as const })),
  ...(api["rejectedFiles"] as FileRejection[]).map(({ file }) => ({ file, type: "rejected" as const })),
];

/** A part of a file that was removed is hidden until the feature has taken it out of its list. */
const filePart = (getter: string) => (context: PartContext): Props => {
  const entry = findEntry(context);
  return entry === undefined ? { hidden: true } : context.api[getter](entry);
};

/**
 * The field that a form reads holds whatever was picked last, also if it was rejected, and nothing after a picker
 * that was closed without a choice. What is shown decides.
 */
function hiddenInput({ api, element, host }: PartContext): Props {
  const input = element as HTMLInputElement;
  const { onclick, disabled: _, ...props } = api["getHiddenInputProps"]() as Props & { onclick: (event: Event) => void };
  const accepted = api["acceptedFiles"] as File[];
  if (input.files?.length !== accepted.length || accepted.some((file, index) => input.files![index] !== file)) {
    const transfer = new DataTransfer();
    for (const file of accepted) transfer.items.add(file);
    input.files = transfer.files;
  }
  return {
    ...props,
    // The machine also disables what can only be read, and then a form does not send it.
    disabled: host.options["disabled"] === true,
    // The browser focuses it to say that a file is missing.
    onfocusin: () => (host.partsNamed("trigger")[0] ?? host.partsNamed("dropzone")[0])?.focus(),
    onclick: (event: Event) => (host.options["readOnly"] === true ? event.preventDefault() : onclick(event)),
  };
}

const isImage = ({ file }: Entry): boolean => file.type.startsWith("image/");

defineHost({
  definition,
  machine,
  connect,
  conversions: {
    acceptedFiles: { toPlain: (files: File[]) => files.map(describe) },
    rejectedFiles: { toPlain: (files: FileRejection[]) => files.map(describeRejection) },
  },
  parts: {
    hiddenInput,
    itemGroup: ({ api }) => {
      // The group does not know which files the feature puts into it.
      const { "data-type": _, ...props } = api["getItemGroupProps"]();
      return props;
    },
    item: filePart("getItemProps"),
    itemName: filePart("getItemNameProps"),
    itemSizeText: filePart("getItemSizeTextProps"),
    itemPreview: filePart("getItemPreviewProps"),
    itemDeleteTrigger: filePart("getItemDeleteTriggerProps"),
    itemPreviewImage: context => {
      const entry = findEntry(context);
      if (entry === undefined || !isImage(entry)) return { hidden: true };
      return context.api["getItemPreviewImageProps"]({ ...entry, url: describe(entry.file).url });
    },
  },
  text: {
    itemName: context => findEntry(context)?.file.name ?? "",
    itemSizeText: context => {
      const entry = findEntry(context);
      return entry === undefined ? "" : context.api["getFileSize"](entry.file);
    },
  },
  form: { values: ["acceptedFiles", "rejectedFiles"], controls: [], buttons: ["trigger", "dropzone"] },
  connected: host => {
    const { element } = host;
    // The machine says nothing if a pick changes nothing, but the field has changed.
    for (const type of ["input", "cancel"]) element.addEventListener(type, () => setTimeout(() => host.refresh()));
    let previous: FileDetails[] = [];
    element.addEventListener("filechange", event => {
      const { acceptedFiles, rejectedFiles } = (event as CustomEvent<{ acceptedFiles: FileDetails[]; rejectedFiles: FileDetails[] }>).detail;
      const current = [...acceptedFiles, ...rejectedFiles];
      const urls = new Set(current.map(({ url }) => url));
      for (const { url } of previous) if (!urls.has(url)) URL.revokeObjectURL(url);
      previous = current;
    });
  },
});
