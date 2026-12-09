import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test } from "vitest";
import RoleSelector from "../components/auth/RoleSelector";

const agent = createAgent();

function RoleFixture() {
  const [role, setRole] = useState("YOUTUBER");
  return <RoleSelector value={role} onChange={setRole} />;
}

test("role choice is named and works with keyboard and agent actions", async () => {
  render(<RoleFixture />);

  const visible = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more");
  for (const entry of visible)
    expect(
      entry.label,
      `${entry.component} ${entry.ref} has no name`,
    ).toBeTruthy();
  expect(visible.some((entry) => entry.label === "Account role")).toBe(true);

  const creator = screen.getByRole("radio", { name: /Creator/ });
  const editor = screen.getByRole("radio", { name: /Editor/ });
  expect(creator.getAttribute("aria-checked")).toBe("true");
  creator.focus();
  await userEvent.keyboard("{ArrowRight}");
  expect(editor.getAttribute("aria-checked")).toBe("true");

  const result = await agent.act({
    steps: [{ ref: "Account role", action: "setValue", args: ["YOUTUBER"] }],
  });
  expect(result.ok, result.error?.message).toBe(true);
  expect(creator.getAttribute("aria-checked")).toBe("true");
});
