import type { NextConfig } from "next";

// Smart TV browsers are often too old to run the main app, so they get the plain TV page.
const fromTv = [
  { type: "header" as const, key: "user-agent", value: ".*(SMART-TV|SmartTV|Web0S).*" },
];

const config: NextConfig = {
  turbopack: { root: import.meta.dirname },
  redirects: async () => [
    { source: "/", has: fromTv, destination: "/tv", permanent: false },
    { source: "/g/:code", has: fromTv, destination: "/tv/:code", permanent: false },
  ],
  rewrites: async () => [
    { source: "/tv", destination: "/tv.html" },
    { source: "/tv/:code", destination: "/tv.html" },
  ],
};

export default config;
