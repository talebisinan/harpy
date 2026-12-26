import { defineFeature } from "@harpy/harpy";
import { Table } from "../table.tsx";

export const BackgroundTable = defineFeature("table").render(() => <Table />);
