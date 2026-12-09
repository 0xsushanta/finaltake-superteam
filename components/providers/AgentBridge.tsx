"use client";

import { useEffect } from "react";
import { createAgent, registerTools } from "@ui-sdk/react/agent";

const agent = createAgent({
  allow: (step) => !step.confirm || window.confirm(step.confirm),
});

export default function AgentBridge() {
  useEffect(() => registerTools(agent, { allow: () => true }), []);
  return null;
}
