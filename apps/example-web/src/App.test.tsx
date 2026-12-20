import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { App } from "./App.tsx";

test("renders the heading", () => {
  render(<App />);
  expect(screen.getByRole("heading", { name: "Gitback kit example" })).toBeInTheDocument();
});

test("the next answer control sets what the fake client answers a post", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.selectOptions(screen.getByRole("combobox", { name: "Next answer" }), "held");
  await user.click(screen.getByRole("button", { name: "Feedback & Bugs" }));
  await user.type(screen.getByRole("textbox", { name: "Message" }), "Dark mode");
  await user.click(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByText("It will be public once the team approves it.")).toBeInTheDocument();
});

test("the Support button opens Support, and the next answer reaches it", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.selectOptions(screen.getByRole("combobox", { name: "Next answer" }), "failed");
  await user.click(screen.getByRole("button", { name: "Support" }));
  await user.type(screen.getByRole("textbox", { name: "Message" }), "Help");
  await user.type(screen.getByRole("textbox", { name: "Your email" }), "maya@example.com");
  await user.click(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't send. Try again.");
});
