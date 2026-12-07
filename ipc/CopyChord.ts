import { mergeTwoHotkeys } from "./KeyToCode";
import type { ItemCopyMode } from "./types";

export function getItemCopyModifiers(
  mode: ItemCopyMode,
  showModsKey: string,
): string[] {
  if (mode === "plain") return ["Ctrl"];

  return mergeTwoHotkeys("Ctrl + C", showModsKey)
    .split(" + ")
    .filter((key) => key !== "C");
}
