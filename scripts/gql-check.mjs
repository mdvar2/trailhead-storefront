// The GraphQL check in `npm run typecheck`, on every operating system.
//
// `hydrogen gql check` gives gql.tada the absolute path of each schema file. On
// Windows that path starts with "C:\", which gql.tada reads as a URL and tries to
// fetch, so it stops with "[Network] fetch failed" before checking any query.
// Relative paths aren't mistaken for URLs, so this writes the same temporary
// tsconfig with relative paths.
//
// It runs the gql.tada inside @shopify/hydrogen on purpose. The newer one at the top of
// node_modules reports nothing at all, not even a misspelt field.
import { spawnSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const root = join(import.meta.dirname, "..");
const hydrogen = "node_modules/@shopify/hydrogen";
const gqlTada = dirname(
  createRequire(join(root, hydrogen, "bin/hydrogen.mjs")).resolve("gql.tada/package.json"),
);
const tsconfig = join(root, `.hydrogen-gql-${process.pid}.json`);

const schema = (name) => ({
  name,
  schema: `./${hydrogen}/dist/${name}.schema.json`,
  tadaOutputLocation: `./${name}-graphql-env.d.ts`,
});

writeFileSync(
  tsconfig,
  JSON.stringify({
    extends: "./tsconfig.json",
    compilerOptions: {
      plugins: [
        {
          name: "gql.tada/ts-plugin",
          schemas: [schema("storefront"), schema("customer-account")],
          trackFieldUsage: false,
        },
      ],
    },
  }),
);

let status = 1;
try {
  const result = spawnSync(
    process.execPath,
    [join(gqlTada, "bin/cli.js"), "check", "--tsconfig", tsconfig, "--fail-on-warn"],
    { cwd: root, stdio: "inherit" },
  );
  if (result.error) throw result.error;
  status = result.status ?? 1;
} finally {
  rmSync(tsconfig, { force: true });
}
if (status === 0) console.log("GraphQL check: no problems.");
process.exit(status);
