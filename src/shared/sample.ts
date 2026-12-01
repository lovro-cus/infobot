import type { VideoSpec } from "./spec";

/** Primer videa — za Remotion Studio in kot zgled v navodilih za model. */
export const sampleSpec: VideoSpec = {
  title: "Where $1,000 a month goes furthest in Europe",
  topic: "median net salary europe 2024",
  scenes: [
    {
      narration: "Same job, same hours. But in some European countries you take home five times more.",
      visual: { type: "title", headline: "Same job. Five times the pay.", subline: "Median net monthly salary, 2024", emoji: "💶" },
    },
    {
      narration: "Switzerland leads by far, with a median net salary of around six thousand euros a month.",
      visual: { type: "big_number", value: 6100, prefix: "€", label: "Switzerland, per month", sublabel: "Median net salary", flag: "ch" },
    },
    {
      narration: "Next come Luxembourg, Denmark and Norway. Slovenia lands in the middle of the pack.",
      visual: {
        type: "bar_ranking",
        title: "Median net salary per month",
        prefix: "€",
        items: [
          { label: "Switzerland", value: 6100, flag: "ch" },
          { label: "Luxembourg", value: 4100, flag: "lu" },
          { label: "Denmark", value: 3900, flag: "dk" },
          { label: "Norway", value: 3700, flag: "no" },
          { label: "Germany", value: 2700, flag: "de" },
          { label: "Slovenia", value: 1500, flag: "si", highlight: true },
          { label: "Bulgaria", value: 700, flag: "bg" },
        ],
      },
    },
    {
      narration: "But Slovenian pay has grown fast, almost doubling since two thousand ten.",
      visual: {
        type: "line_chart",
        title: "Slovenia, median net salary",
        prefix: "€",
        series: [
          {
            name: "Slovenia",
            points: [
              { x: 2010, y: 820 },
              { x: 2013, y: 860 },
              { x: 2016, y: 930 },
              { x: 2019, y: 1080 },
              { x: 2022, y: 1310 },
              { x: 2024, y: 1500 },
            ],
          },
        ],
      },
    },
    {
      narration: "Still, a Swiss worker earns about four times more than a Slovenian one.",
      visual: {
        type: "comparison",
        title: "Monthly take-home pay",
        prefix: "€",
        left: { label: "Switzerland", value: 6100, flag: "ch" },
        right: { label: "Slovenia", value: 1500, flag: "si" },
        note: "Prices in Zurich are also ~70% higher",
      },
    },
    {
      narration: "Follow for one surprising money chart every day.",
      visual: { type: "outro", text: "Would you move for 4× the pay?" },
    },
  ],
  caption: "Median net salaries across Europe — and how fast Slovenia is catching up. Numbers are illustrative sample data.",
  hashtags: ["#salary", "#europe", "#money", "#dataviz"],
  sources: [{ name: "Sample data (demo)", url: "https://example.com" }],
};
