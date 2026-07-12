import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const reactMarkerFraction =
  '(globalThis.crypto&&typeof globalThis.crypto.getRandomValues==="function"?globalThis.crypto.getRandomValues(new Uint32Array(1))[0]/4294967296:0.3141592653589793)';

function removeReactDomMathRandom(): Plugin {
  return {
    name: "remove-react-dom-math-random",
    enforce: "pre",
    transform(code, id) {
      if (!/[\\/]react-dom[\\/]/.test(id) || !code.includes("Math.random()")) {
        return null;
      }

      // React DOM uses Math.random only to namespace private DOM marker keys.
      // Replace that non-password use so the production artifact can uphold the
      // project's strict no-Math.random audit. The deterministic branch exists
      // solely so an unsupported browser can still mount the explanatory UI.
      return {
        code: code.replaceAll("Math.random()", reactMarkerFraction),
        map: null,
      };
    },
  };
}

export default defineConfig({
  base: "/password-generator/",
  plugins: [removeReactDomMathRandom(), react()],
  build: {
    target: "es2022",
    sourcemap: false,
    rollupOptions: {
      treeshake: {
        propertyReadSideEffects: false,
      },
      output: {
        minify: {
          compress: {
            target: "es2022",
            dropConsole: true,
            maxIterations: 10,
            treeshake: {
              propertyReadSideEffects: false,
              unknownGlobalSideEffects: false,
              invalidImportSideEffects: false,
            },
          },
          mangle: {
            toplevel: true,
          },
          codegen: {
            legalComments: "none",
          },
        },
      },
    },
  },
});
