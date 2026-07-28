const roles = ["free", "paid"];

const resources = [
  {
    id: "public-interview-checklist",
    title: "Interview Preparation Checklist",
    description: "A practical checklist for planning interview preparation.",
    resourceUrl: "/resources/interview-checklist",
    accessLevel: "public"
  },
  {
    id: "public-resume-basics",
    title: "Resume Fundamentals",
    description: "Core principles for creating a clear placement resume.",
    resourceUrl: "/resources/resume-fundamentals",
    accessLevel: "public"
  },
  {
    id: "free-aptitude-starter",
    title: "Aptitude Starter Set",
    description: "A limited collection of aptitude practice questions.",
    resourceUrl: "/resources/aptitude-starter",
    accessLevel: "free"
  },
  {
    id: "free-group-discussion",
    title: "Group Discussion Guide",
    description: "Techniques for participating effectively in group discussions.",
    resourceUrl: "/resources/group-discussion-guide",
    accessLevel: "free"
  },
  {
    id: "paid-mock-interviews",
    title: "Complete Mock Interview Library",
    description: "Role-specific mock interviews with model evaluation criteria.",
    resourceUrl: "/resources/mock-interview-library",
    accessLevel: "paid"
  },
  {
    id: "paid-placement-roadmap",
    title: "Placement Sprint Roadmap",
    description: "The complete guided learning path for the Placement Sprint.",
    resourceUrl: "/resources/placement-sprint-roadmap",
    accessLevel: "paid"
  }
];

export function seedCoreData(database) {
  const insertRole = database.prepare("INSERT OR IGNORE INTO roles (name) VALUES (?)");
  const insertResource = database.prepare(`
    INSERT OR IGNORE INTO resources (id, title, description, resource_url, access_level)
    VALUES (@id, @title, @description, @resourceUrl, @accessLevel)
  `);

  const seedTransaction = database.transaction(() => {
    roles.forEach((role) => insertRole.run(role));
    resources.forEach((resource) => insertResource.run(resource));
  });

  seedTransaction();
}
