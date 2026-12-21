import { fileURLToPath } from "node:url";

// Resolve the package environment file independently of the working directory.
process.loadEnvFile(fileURLToPath(new URL("../.env", import.meta.url)));
const { prisma, pool } = await import("../src");

const serviceCategories = [
  {
    id: "2b3ad784-e63b-46a6-9a9b-30383912a66b",
    name: "Plumbing",
    description:
      "Pipe repairs, leak fixes, fixture installation, and drainage work",
  },
  {
    id: "3d248627-0ac4-4368-9571-89ca83fda0dd",
    name: "Electrical",
    description:
      "Wiring, outlet and switch installation, circuit repairs, and lighting",
  },
  {
    id: "0cac70a7-95cb-44e3-baad-9a65b3b6cd82",
    name: "HVAC",
    description:
      "Heating, ventilation, and air conditioning installation and repair",
  },
  {
    id: "63b75e1d-cc4b-4463-9c5d-2a097abfc0d7",
    name: "Carpentry",
    description:
      "Furniture assembly, cabinetry, framing, and general woodwork",
  },
  {
    id: "e9180ff3-12f7-4d89-a062-87266a33cb3e",
    name: "Painting",
    description: "Interior and exterior painting, wall prep, and finishing",
  },
  {
    id: "949426fd-2d33-4cfa-b6ac-9c531dc0e91a",
    name: "Appliance Repair",
    description:
      "Diagnosis and repair of washers, dryers, refrigerators, and ovens",
  },
  {
    id: "e2c329f9-3e64-4ca0-85b3-1c35a45365a5",
    name: "Cleaning",
    description:
      "Deep cleaning, move-in/move-out cleaning, and routine housekeeping",
  },
  {
    id: "5d46dcd3-9ea3-49b4-82b1-f09e355e7076",
    name: "Landscaping",
    description: "Lawn care, gardening, trimming, and outdoor maintenance",
  },
  {
    id: "696e258a-c33f-4984-9015-ca94a93e118f",
    name: "Pest Control",
    description:
      "Inspection and treatment for insects, rodents, and other pests",
  },
  {
    id: "686d7408-cb08-4cb9-9678-1ba3866acaea",
    name: "Locksmith",
    description:
      "Lock installation, repair, rekeying, and emergency lockout service",
  },
] as const;

async function main() {
  for (const category of serviceCategories) {
    await prisma.serviceCategory.upsert({
      where: { id: category.id },
      update: {
        name: category.name,
        description: category.description,
      },
      create: category,
    });
  }

  console.log(`Seeded ${serviceCategories.length} service categories.`);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
  await pool.end();
}
