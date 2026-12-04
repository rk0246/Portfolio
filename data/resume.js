/**
 * Résumé content, transcribed from the PDF in /static/resume.pdf.
 *
 * The page renders these four exports in the same order the PDF does —
 * education first, because that's the lead for a student résumé.
 *
 * Wording stays close to the PDF's own phrasing on purpose. `tags` are the one
 * addition — they're pulled from terms already stated in the bullets, so
 * scanning the page doesn't require reading every line.
 *
 * The PDF is the source for wording, but not a strict subset check: a one-page
 * résumé has to cut things a page with no page count does not. Kaiba Dining
 * Group is here and not in the current PDF for exactly that reason — it is a
 * deliberate difference, not drift, so don't "fix" it by deleting the entry.
 */

export const education = [
  {
    school: "Carnegie Mellon University",
    location: "Pittsburgh, PA",
    degree:
      "B.S. Business Administration — Concentration in AI, Minor in Information Systems",
    dates: "Expected May 2028",
    honors: ["GPA 4.0/4.0", "Dean's List 2025, 2026"],
    coursework: [
      "Machine Learning for Business Analytics",
      "Database Design & Development",
      "Methods for Statistics & Data Science",
      "Optimization for Business",
      "Multivariate Analysis",
      "Advanced AI & Business Strategy",
    ],
  },
];

export const experience = [
  {
    role: "Head of Product Strategy",
    company: "ScottyLabs",
    location: "Pittsburgh, PA",
    dates: "June 2025 — Present",
    impact: [
      "Lead a 10-person product analytics and GTM team supporting 9–13 student tech projects each semester, using PostHog, user testing, and competitor analysis to guide product decisions.",
      "Launched Terrier to 1,000+ students at TartanHacks, turning hundreds of feedback responses into 12 features.",
      "Drove CMU Eats product and launch strategy, growing visitors by 34% across 4K monthly users.",
    ],
    tags: ["Product Strategy", "GTM", "PostHog", "User Testing"],
  },
  {
    role: "Handshake AI Fellow",
    company: "Handshake AI",
    location: "Remote",
    dates: "January 2026 — Present",
    impact: [
      "Evaluated hundreds of AI-generated images for quality, accuracy, and realism to improve model training.",
    ],
    tags: ["Model Evaluation", "Image Generation"],
  },
  {
    role: "Data Analyst and Consultant",
    company: "Students Using Data for Social Good",
    location: "Pittsburgh, PA",
    dates: "January 2026 — May 2026",
    impact: [
      "Built a Power BI dashboard analyzing data from over 700 users to determine success rates for an online resume builder and job application tool.",
      "Collaborated in a team of 4 to clean and merge 2,000+ rows across 7 spreadsheets into one unified dataset.",
      "Translated dashboard results into verified success metrics nonprofit partners used to demonstrate impact.",
    ],
    tags: ["Power BI", "Data Cleaning", "Nonprofit"],
  },
  {
    role: "Marketing Intern",
    company: "Zeon Capital",
    location: "Remote",
    dates: "April 2025 — June 2025",
    impact: [
      "Grew Instagram engagement by 300% through short-form video campaigns for a quant copy-trading platform.",
      "Conducted market research and SWOT analysis on 5 competitor platforms to build a daily content calendar.",
    ],
    tags: ["Short-form Video", "Market Research", "SWOT"],
  },
  {
    role: "Data Analysis and Accounting Intern",
    company: "Kaiba Dining Group",
    dates: "June 2023 — August 2023",
    impact: [
      "Assisted with accrual-basis accounting and maintained financial data using spreadsheets.",
      "Supported marketing and data-driven decision-making through basic analytics.",
    ],
    tags: ["Accounting", "Analytics", "Spreadsheets"],
  },
];

/** The PDF's "Projects" block. An optional `note` (an honour) or `role`
    renders under the title. */
export const projects = [
  {
    title: "Spotify Listening Prediction",
    dates: "October 2026",
    impact: [
      "Predicted song listening behavior for 1,960 users across 990 songs in Python, comparing random forest, k-NN, and PCA models.",
      "Tuned hyperparameters with 5-fold cross-validation, reaching an out-of-sample AUC of 0.80 with random forest.",
    ],
    tags: ["Python", "Random Forest", "k-NN", "PCA"],
  },
  {
    title: "LA Airbnb Market Analysis",
    dates: "May 2026",
    impact: [
      "Built a SQLite database of 170k+ listings and 5.7M reviews from 4 quarterly snapshots of LA Airbnb data.",
      "Wrote 15 SQL queries to track LA market trends, finding listings grew 10.3% and nightly prices rose 4.4%.",
      "Identified listing success drivers, showing small hosts and short minimum stays drive higher occupancy.",
    ],
    tags: ["SQL", "SQLite", "Market Analysis"],
  },
  {
    title: "YouTube + Freelance Creator",
    dates: "2020 — Present",
    impact: [
      "Built and scaled a YouTube channel to 20K+ subscribers and 4M+ views by analyzing CTR, retention, and view-duration data to optimize thumbnails, titles, and video structure.",
      "Generated $5K+ in revenue from YouTube monetization and paid photo/video work for clients, including a YC startup.",
    ],
    tags: ["YouTube", "Photography", "Videography"],
  },
];

export const skills = [
  {
    group: "Software",
    items: [
      "VS Code",
      "Claude Code",
      "Excel",
      "PostHog",
      "Figma",
      "Photoshop",
      "Premiere Pro",
      "Unity",
    ],
  },
  {
    group: "Technical",
    items: [
      "Python",
      "SQL (PostgreSQL)",
      "MongoDB",
      "R",
      "HTML",
      "CSS",
      "Photography",
      "Film Production",
      "Marketing",
    ],
  },
  { group: "Languages", items: ["English", "Korean", "Spanish"] },
];
