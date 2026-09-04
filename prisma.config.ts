import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Client generation does not connect to the database; migrations/runtime calls still require a real URL.
    url: process.env.DATABASE_URL ?? "",
  },
});
