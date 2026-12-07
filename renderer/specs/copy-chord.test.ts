import { getItemCopyModifiers } from "@ipc/CopyChord";
import { describe, expect, it } from "vitest";

describe("item copy modifiers", () => {
  it("includes the game's show-mods key in advanced mode", () => {
    expect(getItemCopyModifiers("advanced", "Alt")).toEqual([
      "Ctrl",
      "Alt",
    ]);
  });

  it("uses Ctrl+C in plain compatibility mode", () => {
    expect(getItemCopyModifiers("plain", "Alt")).toEqual(["Ctrl"]);
  });

  it("does not duplicate Ctrl when it is the game's show-mods key", () => {
    expect(getItemCopyModifiers("advanced", "Ctrl")).toEqual(["Ctrl"]);
  });
});
