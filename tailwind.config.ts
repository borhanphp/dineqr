import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bkash: "#E2136E",
        nagad: "#F7941D",
        rocket: "#8C3494",
        upay: "#0054A6",
      },
    },
  },
  plugins: [],
};
export default config;

