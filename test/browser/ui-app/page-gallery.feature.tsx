import { defineFeature, runOn } from "@harpy/harpy";
import { Gallery } from "./gallery.tsx";

export const PageGallery = runOn.page(defineFeature("page-gallery")
  .state(null)
  .render(() => <Gallery />));
