import { reactRouter } from "@react-router/dev/vite";
import { localHttps } from "@shopify/hydrogen/vite";
import { oxygen } from "@shopify/mini-oxygen/vite";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const oxygenPlugins = oxygen();
const enabled = process.env.npm_lifecycle_event === "dev:https";
const httpsOptions = { enabled };

export default defineConfig(({ command }) => ({
  plugins: [localHttps(httpsOptions), tailwindcss(), ...oxygenPlugins, reactRouter()],
  resolve: {
    tsconfigPaths: true,
    // In dev, `@shopify/hydrogen` resolves to its development build, but
    // `@shopify/hydrogen/customer-account` has only a production build. Each
    // build has its own private symbol that ties cart handlers to a customer
    // session, so signing in fails locally with "cartServerHandlers must be
    // created by createCartServerHandlers with the customerSession option".
    // Use the production build in dev too: it is what Oxygen runs.
    alias:
      command === "serve"
        ? [
            {
              find: /^@shopify\/hydrogen$/,
              replacement: fileURLToPath(
                new URL("./node_modules/@shopify/hydrogen/dist/core/index.mjs", import.meta.url),
              ),
            },
          ]
        : [],
  },
  build: {
    // Allow a strict Content-Security-Policy
    // without inlining assets as base64:
    assetsInlineLimit: 0,
  },
  ssr: {
    optimizeDeps: {
      /**
       * Include dependencies here if they throw CJS<>ESM errors.
       * For example, for the following error:
       *
       * > ReferenceError: module is not defined
       * >   at /Users/.../node_modules/example-dep/index.js:1:1
       *
       * Include 'example-dep' in the array below.
       * @see https://vitejs.dev/config/dep-optimization-options
       */
      include: [
        "react",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "react-dom",
        "react-dom/server",
        "react-router > set-cookie-parser",
        "react-router > cookie",
        "react-router",
      ],
    },
  },
  server: {
    allowedHosts: [".tryhydrogen.dev"],
  },
}));
