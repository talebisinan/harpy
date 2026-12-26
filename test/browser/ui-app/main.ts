import { mount } from "@harpy/harpy";
import { BackgroundGallery } from "./background-gallery.feature.tsx";
import { PageGallery } from "./page-gallery.feature.tsx";
import { ServerGallery } from "./server-gallery.feature.tsx";

const places = { page: PageGallery, background: BackgroundGallery, server: ServerGallery };
const place = (new URL(location.href).searchParams.get("place") ?? "background") as keyof typeof places;
mount(places[place], document.querySelector("main")!);
