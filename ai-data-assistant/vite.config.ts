import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { defineConfig } from "vite";
import viteReact from "@vitejs/plugin-react";

const isBuild = process.env.CF_PAGES === "1" || process.argv.includes("build");

export default defineConfig(async () => {
  const plugins = [];
  if (isBuild) {
    const { cloudflare } = await import("@cloudflare/vite-plugin");
    plugins.push(cloudflare({ viteEnvironment: { name: "ssr" } }));
  }
  plugins.push(tanstackStart({ srcDirectory: "app", tsr: { autoCodeSplitting: true } }), viteReact());
  return { server: { port: 3000 }, plugins };
});
