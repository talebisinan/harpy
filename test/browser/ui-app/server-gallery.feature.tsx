import { defineFeature, runOn } from "@harpy/harpy";
import { Gallery } from "./gallery.tsx";

export const ServerGallery = runOn.server(defineFeature("server-gallery")
  .state(null)
  .render(() => <Gallery />));
