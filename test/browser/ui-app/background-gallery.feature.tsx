import { defineFeature } from "@harpy/harpy";
import { Gallery } from "./gallery.tsx";

export const BackgroundGallery = defineFeature("background-gallery")
  .state(null)
  .render(() => <Gallery />);
