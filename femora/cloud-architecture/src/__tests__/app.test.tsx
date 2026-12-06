import { describe, expect, it } from "vitest";
import { render, screen, act } from "@testing-library/react";
import App from "../App";
import { SECTIONS } from "../data/sections";

describe("app navigation", () => {
  it("renders every section without crashing", async () => {
    for (const s of SECTIONS) {
      window.location.hash = `#/${s.id}`;
      const { unmount } = render(<App />);
      await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
      expect(await screen.findByRole("heading", { level: 1 }, { timeout: 4000 })).toBeTruthy();
      unmount();
    }
  }, 60000);
});
