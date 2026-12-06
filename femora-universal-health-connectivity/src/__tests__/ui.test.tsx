import { describe, expect, it } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "../App";
import Leadership, { SLIDES } from "../pages/Leadership";
import Security from "../pages/Security";
import Architecture from "../pages/Architecture";
import CostModel from "../pages/CostModel";
import { SECTIONS } from "../data/sections";

describe("navigation", () => {
  it("renders every section from its hash route without crashing", async () => {
    for (const s of SECTIONS) {
      window.location.hash = `/${s.id}`;
      const { unmount } = render(<App />);
      await waitFor(() => expect(document.querySelector("main h1, main h2")).toBeTruthy(), { timeout: 4000 });
      unmount();
    }
  }, 60000);
});

describe("presentation", () => {
  it("has 14 slides and responds to the keyboard", () => {
    expect(SLIDES).toHaveLength(14);
    render(<Leadership />);
    expect(screen.getByText("1 / 14")).toBeInTheDocument();
    act(() => { fireEvent.keyDown(window, { key: "ArrowRight" }); });
    expect(screen.getByText("2 / 14")).toBeInTheDocument();
    act(() => { fireEvent.keyDown(window, { key: "End" }); });
    expect(screen.getByText("14 / 14")).toBeInTheDocument();
    act(() => { fireEvent.keyDown(window, { key: "ArrowLeft" }); });
    expect(screen.getByText("13 / 14")).toBeInTheDocument();
  });
});

describe("consent screen", () => {
  it("grants and then revokes a scope", () => {
    render(<Security />);
    fireEvent.click(screen.getByRole("button", { name: /Allow Wearable data/ }));
    const revoke = screen.getAllByRole("button", { name: /Revoke/ })[0];
    fireEvent.click(revoke);
    expect(screen.getAllByText("revoked").length).toBeGreaterThan(0);
    expect(screen.getByRole("log").textContent).toMatch(/wearables:read revoked/);
  });
});

describe("3D architecture", () => {
  it("falls back to the 2D view when WebGL is unavailable (jsdom)", async () => {
    render(<Architecture />);
    await waitFor(() => expect(screen.getByRole("group", { name: /Two-dimensional/i })).toBeInTheDocument());
  });
});

describe("cost calculator", () => {
  it("switches currency", () => {
    render(<CostModel />);
    expect(screen.getAllByText(/CAD/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("radio", { name: "USD" }));
    expect(screen.getByRole("radio", { name: "USD" })).toHaveAttribute("aria-checked", "true");
  });
});
