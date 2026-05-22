/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: {
          0: "var(--surface-0)",
          1: "var(--surface-1)",
          2: "var(--surface-2)",
          3: "var(--surface-3)",
        },
        diff: {
          add: "var(--diff-add)",
          del: "var(--diff-del)",
          mod: "var(--diff-mod)",
          addFg: "#4ade80",
          delFg: "#f87171",
          modFg: "#facc15",
        },
      },
    },
  },
  plugins: [],
};
