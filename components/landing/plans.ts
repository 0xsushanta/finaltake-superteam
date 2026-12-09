export const creatorFeatures = [
  "A project for every video",
  "Source footage, cuts and thumbnails",
  "Notes pinned to the exact frame",
  "Creator approval before publishing",
  "Publishing from the creator's channel",
];

export const teamFeatures = [
  "More creators and editors, planned",
  "A shared workspace, planned",
  "Flexible roles, planned",
];

export type CompareGroup = {
  title: string;
  rows: { label: string; creator: string; team: string }[];
};

export const comparison: CompareGroup[] = [
  {
    title: "Projects",
    rows: [
      { label: "Projects", creator: "Included", team: "Planned" },
      {
        label: "Source footage and cuts",
        creator: "Included",
        team: "Planned",
      },
      {
        label: "Every version stays attached",
        creator: "Included",
        team: "Planned",
      },
      { label: "Thumbnails", creator: "Included", team: "Planned" },
    ],
  },
  {
    title: "Review",
    rows: [
      {
        label: "Notes on the exact frame",
        creator: "Included",
        team: "Planned",
      },
      { label: "Creator approval", creator: "Included", team: "Planned" },
      {
        label: "Editors per project",
        creator: "One",
        team: "Flexible, planned",
      },
      {
        label: "Shared team workspace",
        creator: "Not available",
        team: "Planned",
      },
    ],
  },
  {
    title: "Publishing",
    rows: [
      {
        label: "YouTube publishing",
        creator: "Creator's channel",
        team: "Planned",
      },
      { label: "Channel password", creator: "Never required", team: "Planned" },
    ],
  },
  {
    title: "Plan",
    rows: [
      { label: "Price", creator: "$5 / month", team: "Not set" },
      { label: "Trial", creator: "5 days free", team: "Not available" },
      { label: "Onboarding", creator: "Self-serve", team: "Planned" },
      { label: "Support", creator: "GitHub issues", team: "Planned" },
    ],
  },
];
