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
  connected: ({ element }) => {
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
