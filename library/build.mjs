// Turns each open course into backend/Library/<slug>.json, with the lesson text already converted to safe HTML.
//
//   node build.mjs <folder with the course repositories, each cloned as owner_name>
//
// The commit of each clone goes into the image addresses, so an image never changes under its address.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { toString } from "hast-util-to-string";
import yaml from "js-yaml";
import JSON5 from "json5";
import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { SKIP, visit } from "unist-util-visit";
import { courses } from "./courses.mjs";

const CDN = "https://cdn.edlumio.com";
const IMAGE = /\.(png|jpe?g|gif|svg|webp|avif)$/i;
const clones = path.resolve(process.argv[2] ?? "sources");
const out = path.resolve(import.meta.dirname, "../backend/Library");

const uuid = (text) => {
  const hex = createHash("sha256").update(`edlumio-library:${text}`).digest("hex");
  return [hex.slice(0, 8), hex.slice(8, 12), `8${hex.slice(13, 16)}`, `8${hex.slice(17, 20)}`, hex.slice(20, 32)].join("-");
};
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const natural = (a, b) => a.localeCompare(b, "en", { numeric: true });
const answer = (body) => `\n<details><summary>Show the answer</summary>\n\n${body}\n\n</details>\n`;

/** Changes the text outside fenced code blocks, so that code samples stay as they are. */
const outsideCode = (text, change) =>
  text.split(/(^ *(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ *\2`*~* *$)/m).filter((_, i) => i % 3 !== 2).map((part, i) => (i % 2 ? part : change(part))).join("");

function frontMatter(text) {
  const match = text.match(/^---\n([\s\S]*?)\n---\n/);
  return match ? [yaml.load(match[1]) ?? {}, text.slice(match[0].length)] : [{}, text];
}

// ---------------------------------------------------------------- Markdown to HTML

const schema = {
  ...defaultSchema,
  clobberPrefix: "",
  tagNames: [...defaultSchema.tagNames.filter((t) => t !== "input"), "figure", "figcaption", "aside", "mark", "u"],
  attributes: {
    ...defaultSchema.attributes,
    code: [["className", /^language-./, "math-inline", "math-display"]],
    aside: [["className", "note"]],
    img: ["src", "alt", "title", "width", "height"],
    a: ["href", "title"],
    "*": ["id", "align", "colSpan", "rowSpan", "open"],
  },
  protocols: { ...defaultSchema.protocols, src: ["https"], href: ["https", "http", "mailto"] },
  strip: ["script", "style", "iframe", "svg", "video", "audio", "object"],
};

function rewrite({ source, dir, title, images }) {
  const resolve = (link) => path.posix.normalize(path.posix.join(dir, decodeURI(link.split(/[?#]/)[0])));
  return (tree) => {
    let first = true;
    visit(tree, "element", (node, index, parent) => {
      const { tagName, properties } = node;
      if (/^h[1-6]$/.test(tagName)) {
        // The page already shows the lesson's title.
        if (first && tagName === "h1" && parent) {
          first = false;
          parent.children.splice(index, 1);
          return [SKIP, index];
        }
        first = false;
        if (tagName === "h1") node.tagName = "h2";
        const id = toString(node).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
        if (id) properties.id ??= id;
      }
      if (tagName === "img") {
        const src = String(properties.src ?? "");
        if (/^https?:/.test(src)) {
          const hub = src.match(/^https:\/\/huggingface\.co\/(datasets\/[\w.-]+\/[\w.-]+\/resolve\/main\/[^?#]+)/);
          const raw = src.match(/^https:\/\/(?:raw\.githubusercontent\.com|github\.com)\/([\w.-]+\/[\w.-]+)\/(?:(?:raw|blob)\/)?(?:refs\/heads\/)?(?:main|master)\/([^?#]+)/);
          if (/shields\.io|badge|visitor|opencollective|clarity\.ms/.test(src)) properties.src = "";
          else if (hub && IMAGE.test(hub[1])) properties.src = `${CDN}/hf/${hub[1]}`;
          else if (raw && raw[1].toLowerCase() === source.repo?.toLowerCase() && source.files.has(decodeURI(raw[2]))) properties.src = `${CDN}/gh/${source.repo}/${source.commit}/${raw[2]}`;
          else properties.src = src.replace(/^http:/, "https:");
        } else {
          const file = src && source.files ? resolve(src) : "";
          properties.src = source.files?.has(file) && IMAGE.test(file) ? `${CDN}/gh/${source.repo}/${source.commit}/${encodeURI(file)}` : "";
        }
        if (!properties.src) {
          parent.children.splice(index, 1);
          return [SKIP, index];
        }
        images.add(properties.src);
        properties.loading = "lazy";
        properties.decoding = "async";
        properties.alt ??= "";
      }
      if (tagName === "a" && properties.href && !String(properties.href).startsWith("#")) {
        const link = String(properties.href);
        let own = source.lessonUrl?.(link, resolve);
        // Hugging Face writes links from the folder that the lesson is in.
        if (!own && source.lessonUrl && !/^(\/|#|\w+:)/.test(link)) own = source.lessonUrl(`https://github.com/${source.repo}/blob/main/${resolve(link)}${link.includes("#") ? `#${link.split("#")[1]}` : ""}`, resolve);
        // It may also be a lesson of another course that we have.
        if (!own) {
          const full = source.link?.(link) ?? link;
          if (/^https?:/.test(full)) own ??= allLinks.map((find) => find(full, resolve)).find(Boolean);
        }
        if (own) {
          properties.href = own;
          return;
        }
        let href = source.link?.(String(properties.href)) ?? String(properties.href);
        if (!/^(https?:|mailto:)/.test(href)) {
          const file = source.files ? resolve(href) : "";
          // A link that is already broken in the original becomes plain text.
          if (source.files && !source.files.has(file) && ![...source.files].some((f) => f.startsWith(`${file.replace(/\/$/, "")}/`))) {
            node.tagName = "span";
            node.properties = {};
            return;
          }
          href = source.repo ? `https://github.com/${source.repo}/blob/${source.commit}/${encodeURI(file)}` : "";
        }
        properties.href = href;
        properties.target = "_blank";
        properties.rel = "noopener noreferrer";
      }
    });
    // Links and paragraphs that only held a removed picture.
    visit(tree, "element", (node, index, parent) => {
      if ((node.tagName === "a" || node.tagName === "p") && parent && !toString(node).trim() && !JSON.stringify(node).includes('"tagName":"img"')) {
        parent.children.splice(index, 1);
        return [SKIP, index];
      }
    });
  };
}

function toHtml(markdown, options) {
  // Sample keys in the lessons look like real ones to security scanners.
  markdown = markdown.replace(/(SharedAccessKey=)[A-Za-z0-9+/]{20,}={0,2}/g, "$1your-key");
  return String(
    unified()
      .use(remarkParse)
      .use(remarkGfm)
      .use(remarkMath, { singleDollarTextMath: options.math ?? false })
      .use(remarkRehype, { allowDangerousHtml: true })
      .use(rehypeRaw)
      .use(() => rewrite(options))
      .use(rehypeSanitize, { ...schema, attributes: { ...schema.attributes, img: [...schema.attributes.img, "loading", "decoding"], a: [...schema.attributes.a, "target", "rel"] } })
      .use(rehypeHighlight, { detect: false })
      .use(rehypeKatex, { output: "mathml", strict: "ignore", throwOnError: false })
      .use(rehypeStringify)
      .processSync(markdown),
  );
}

/** For each course, what lessonLinks returned. */
const allLinks = [];

/** Finds the lesson that a link points to, so that it opens on Edlumio and not on the original site. */
function lessonLinks(course, source, lessons) {
  const id = new Map();
  for (const { file, also = [] } of lessons) {
    for (const f of [file, ...also]) id.set(f.toLowerCase(), uuid(`${course.slug} ${file}`));
  }
  const page = new URL(course.url);
  return (link, resolve) => {
    const [address, hash = ""] = link.split("#");
    if (!address) return null;
    let target = address;
    try {
      const full = (source.link?.(address) ?? address).split("?")[0]
        .replace(/^https:\/\/huggingface\.co\/(?:course|learn\/nlp-course)\//, "https://huggingface.co/learn/llm-course/");
      if (/^https?:/.test(full)) {
        const { host, pathname } = new URL(full);
        const git = pathname.match(/^\/([^/]+\/[^/]+)\/(?:blob|tree)\/[^/]+\/(.+)$/);
        if (host === "github.com" && git && git[1].toLowerCase() === course.repo.toLowerCase()) target = decodeURI(git[2]);
        else if (course.format === "webdev" && host === "web.dev") target = `src/site/content/en${pathname}`;
        else if (host === page.host && host !== "github.com") {
          const base = page.pathname.replace(/\/$/, "");
          if (!pathname.startsWith(`${base}/`)) return null;
          const root = { huggingface: `${course.path}/`, carpentries: "episodes/", mdbook: "src/", mkdocs: "courses/" }[course.format] ?? "";
          target = root + decodeURI(pathname.slice(base.length + 1)).replace(/^en\//, "");
        } else return null;
      } else target = resolve(address);
    } catch {
      return null;
    }
    const path = target.toLowerCase().replace(/\/$/, "").replace(/\.html$/, "");
    const folder = `${path.replace(/\/?(readme|index)\.md$/, "")}/`;
    const ending = `/${path.split("/").slice(-2).join("/")}`;
    const files = [...id.keys()];
    const found = ["", ".md", ".mdx", ".rmd", "/index.md", "/readme.md"].map((end) => id.get(path + end)).find(Boolean)
      // A link to a whole chapter opens its first lesson.
      ?? id.get(folder.length > 1 && !source.files.has(target) || /(readme|index)\.md$/.test(path) ? files.find((f) => folder !== "/" && f.startsWith(folder)) : undefined)
      // A few links in the originals have the wrong folder in front.
      ?? id.get(source.files.has(target) || !/\.md$/.test(path) || files.filter((f) => f.endsWith(ending)).length !== 1 ? undefined : files.find((f) => f.endsWith(ending)));
    return found ? `/courses/${uuid(course.slug)}?lecture=${found}${hash && `#${hash}`}` : null;
  };
}

// ---------------------------------------------------------------- The formats

const headingOf = (text, fallback) => {
  const line = text.match(/^#\s+(.+)$/m)?.[1] ?? fallback;
  return toString(unified().use(remarkParse).use(remarkRehype).runSync(unified().use(remarkParse).parse(line)))
    .replace(/\[\[.*?\]\]/g, "").replace(/\{#.*?\}/g, "").replace(/:[a-z_]+:/g, "").trim();
};

/** GitHub's own callouts: a quote that starts with [!NOTE]. */
const callouts = (text) =>
  outsideCode(text, (t) => t.replace(/^> *\[!(\w+)\] *\n?((?:>?.+(?:\n|$))+)/gm, (_, kind, body) =>
    `<aside class="note">\n\n**${kind[0]}${kind.slice(1).toLowerCase()}**\n\n${body.replace(/^> ?/gm, "")}\n\n</aside>\n\n`));

const video = (id) => `https://www.youtube.com/watch?v=${id}`;

const formats = {
  readmes(course, { files, read }) {
    const wanted = [...files].filter((f) => course.pick.test(f)).sort(natural);
    const rank = (f) => (course.first?.some((start) => f.startsWith(start)) ? 0 : 1);
    return wanted.sort((a, b) => rank(a) - rank(b)).map((file) => {
      const text = callouts(read(file).replace(/\r/g, ""));
      return { file, title: headingOf(text, file), text };
    });
  },

  carpentries(course, { read }) {
    const { episodes } = yaml.load(read("config.yaml"));
    const names = { objectives: "What you'll learn", questions: "Questions", keypoints: "Key points", prereq: "Before you start" };
    return episodes.map((name) => {
      const file = `episodes/${name}`;
      const [{ title }, body] = frontMatter(read(file).replace(/\r/g, ""));
      const stack = [];
      const text = outsideCode(body, (t) => t.replace(/^(#+ .*?)\s*\{#.*\}$/gm, "$1").replace(/^ *:{3,} *(\w*).*$/gm, (_, kind) => {
        if (!kind) return stack.length ? `\n\n${stack.pop()}\n\n` : "";
        if (kind === "solution" || kind === "hint") {
          stack.push("</details>");
          return `\n\n<details><summary>Show the ${kind}</summary>\n\n`;
        }
        // Notes for the teacher, not the student.
        if (kind === "instructor") {
          stack.push("</instructor-only>");
          return "\n\n<instructor-only>\n\n";
        }
        stack.push("</aside>");
        return `\n\n<aside class="note">\n\n${names[kind] ? `**${names[kind]}**\n\n` : ""}`;
      }).replace(/!\[([^\]]*)\]\(([^)]+)\)\{([^}]*)\}/g, (_, caption, src, attributes) => {
        const alt = attributes.match(/alt=(['"])([\s\S]*?)\1/)?.[2] ?? caption;
        return `![${alt.replace(/[[\]\n]/g, " ")}](${src})`;
      })).replace(/<instructor-only>[\s\S]*?<\/instructor-only>/g, "");
      return { file, title: String(title), text };
    });
  },

  huggingface(course, { read, files }) {
    const lessons = [];
    for (const unit of yaml.load(read(`${course.path}/_toctree.yml`))) {
      for (const { local, title, local_fw: byFramework } of unit.sections ?? []) {
        const file = `${course.path}/${local ?? byFramework?.pt}.mdx`;
        if (!files.has(file) || /discord|certif|get-certificate|live\d|TableOfContents/i.test(file)) continue;
        let first = null;
        let text = read(file).replace(/\r/g, "").replace(/<!--[\s\S]*?-->/g, "");
        text = text.replace(/\{#if fw === 'pt'\}([\s\S]*?)\{:else\}[\s\S]*?\{\/if\}/g, "$1").replace(/\{[#/:](if|else)[^}]*\}/g, "");
        text = outsideCode(text, (t) => t
          .replace(/<Question\s+choices=\{(\[[\s\S]*?\])\}\s*\/>/g, (all, list) => {
            const choices = JSON5.parse(list.replace(/\/\*[\s\S]*?\*\//g, ""));
            const right = choices.filter((c) => c.correct);
            return `\n${choices.map((c) => `- ${c.text}`).join("\n")}\n${answer(right.map((c) => `**${c.text}**\n\n${c.explain ?? ""}`).join("\n\n"))}`;
          })
          .replace(/<Youtube\s+id="([^"]+)"[^>]*\/?>(<\/Youtube>)?/gi, (_, id) => ((first ??= video(id)) === video(id) ? "" : `[Watch the video on YouTube](${video(id)})`))
          .replace(/<(CourseFloatingBanner|FrameworkSwitchCourse|DocNotebookDropdown|EditOnGithub)[\s\S]*?\/>/g, "")
          .replace(/<Tip[^>]*>/g, '\n<aside class="note">\n\n').replace(/<\/Tip>/g, "\n\n</aside>\n")
          .replace(/<\/?(hfoptions?|div|iframe|a class)[^>]*>/g, "")
          .replace(/\[\[[^\]]*\]\]/g, "").replace(/^(#+ .*?)\s*\{#.*\}$/gm, "$1")
          .replace(/\\\\\(([\s\S]+?)\\\\\)/g, (_, tex) => `$$${tex.trim()}$$`).replace(/\\\\\[([\s\S]+?)\\\\\]/g, (_, tex) => `\n\n$$\n${tex.trim()}\n$$\n\n`));
        text = callouts(text.replace(/^( *`{3})(\w+) out$/gm, "$1$2"));
        const plain = String(title).replace(/\p{Extended_Pictographic}/gu, "").trim();
        const unitName = String(unit.title).replace(/\p{Extended_Pictographic}/gu, "").trim();
        lessons.push({ file, title: unitName.endsWith(plain) ? unitName : `${unitName}: ${plain}`, text, videoUrl: first });
      }
    }
    return lessons;
  },

  webdev(course, { root, read }) {
    const base = "src/site/content/en/learn";
    return yaml.load(read(`src/site/_data/courses/${course.path}/toc.yml`)).flatMap((item) => [item, ...(item.sections ?? [])]).filter((item) => item.url).flatMap(({ url }) => {
      const dir = `${base}/${url.replace(/^\/learn\//, "").replace(/\/$/, "")}`;
      if (dir === `${base}/${course.path}` || !fs.existsSync(path.join(root, dir, "index.md"))) return [];
      const [{ title }, body] = frontMatter(read(`${dir}/index.md`).replace(/\r/g, ""));
      const value = (args, name) => args.match(new RegExp(`${name}\\s*[=:]\\s*(["'])([\\s\\S]*?)\\1`))?.[2] ?? "";
      const tag = (names, change) => (t) => t.replace(new RegExp(`\\{%-?\\s*(${names})\\b([\\s\\S]*?)-?%\\}`, "g"), (_, name, args) => change(args, name));
      const quiz = (name) => {
        const file = path.join(root, dir, `${name}.assess.yml`);
        if (!fs.existsSync(file)) return "";
        const { questions = [] } = yaml.load(fs.readFileSync(file, "utf8"));
        return questions.map((q) => {
          const right = String(q.correctAnswers ?? "").split(",").map(Number);
          return `\n\n<aside class="note">\n\n**Check your understanding**\n\n${q.stimulus ?? ""}\n\n${q.stem ?? ""}\n\n${(q.options ?? []).map((o) => `- ${String(o.content).trim().replace(/\n/g, "\n  ")}`).join("\n")}\n${answer((q.options ?? []).filter((_, i) => right.includes(i)).map((o) => `**${String(o.content).trim()}**\n\n${o.rationale ?? ""}`).join("\n\n"))}\n</aside>\n\n`;
        }).join("");
      };
      const text = outsideCode(body, (t) => [
        tag("Codepen", (a) => (value(a, "id") ? `\n<a href="https://codepen.io/${value(a, "user")}/pen/${value(a, "id")}">Open the live example on CodePen</a>\n` : "")),
        tag("Glitch", (a) => ((value(a, "id") || a.match(/'([^']+)'/)?.[1]) ? "" : "")),
        // The repository doesn't hold the pictures, and the server it names for them is gone.
        tag("Img", (a) => (value(a, "alt") ? `\n<a href="https://web.dev${url}">See the picture on web.dev: ${escape(value(a, "alt"))}</a>\n` : "")),
        tag("YouTube", (a) => `\n[Watch the video on YouTube](${video(value(a, "id") || a.match(/['"]([\w-]{11})['"]/)?.[1])})\n`),
        tag("Assessment", (a) => quiz(a.match(/['"]([^'"]+)['"]/)?.[1])),
        tag("Aside", () => '\n<aside class="note">\n\n'),
        tag("endAside", () => "\n\n</aside>\n"),
        tag("Compare", (a) => `\n\n**${/worse/.test(a) ? "Don't" : "Do"}**\n\n`),
        tag("DetailsSummary", () => "<summary>"),
        tag("endDetailsSummary", () => "</summary>\n\n"),
        tag("Details", () => "\n<details>\n"),
        tag("endDetails", () => "\n\n</details>\n"),
        tag("Blockquote", () => "\n\n> "),
        // What is left has no meaning outside the original site: browser tables, short films and layout.
        (x) => x.replace(/\{%[\s\S]*?%\}/g, "").replace(/\{:[^}]*\}/g, "").replace(/ *\{: *[#.][\w-]+ *\}/g, ""),
      ].reduce((x, change) => change(x), t));
      return [{ file: `${dir}/index.md`, title: String(title), text }];
    });
  },

  mdbook(course, { read, files }) {
    const lessons = [];
    let part = "";
    for (const line of read("src/SUMMARY.md").split("\n")) {
      const heading = line.match(/^# (.+)/);
      if (heading) part = heading[1];
      const item = line.match(/^(\s*)- \[(.+?)\]\((.+?)\)/);
      if (!item || !part || !files.has(`src/${item[3]}`)) continue;
      if (/Final Words|Glossary|Credits/.test(part)) break;
      const [, indent, name, file] = item;
      const page = read(`src/${file}`).replace(/<!--[\s\S]*?-->/g, "").replace(/^---\n[\s\S]*?\n---\n/, "")
        .replace(/\{\{#include ([^}:]+)(?::([^}]*))?\}\}/g, (_, target, part2) => include(path.posix.join("src", path.posix.dirname(file), target.trim()), part2))
        .replace(/\{\{[%#][^}]*\}\}/g, "")
        .replace(/^```(\w+)[^\n]*/gm, "```$1")
        // The original site hides code lines that start with "# ".
        .replace(/^```rust\n[\s\S]*?^```$/gm, (code) => code.replace(/^#( .*)?\n/gm, ""))
        .replace(/<details>(?!\s*<summary>)/g, "<details>\n<summary>More about this</summary>\n");
      if (!indent) lessons.push({ file: `src/${file}`, title: `${part.replace(/^(\w+ \d): /, "$1, ")}: ${name.replace(/`/g, "")}`, text: page });
      else {
        // The pages of one section are slides, so they make one lesson together.
        const lesson = lessons.at(-1);
        (lesson.also ??= []).push(`src/${file}`);
        lesson.text += `\n\n${page.replace(/^(#+) /m, "## ")}`;
      }
    }
    return lessons;

    function include(file, anchor) {
      if (!files.has(file)) return "";
      const text = read(file).replace(/^\/\/ Copyright[\s\S]*?limitations under the License\.\n\n?/m, "");
      if (!anchor) return text.replace(/^.*\/\/ ?ANCHOR.*\n/gm, "");
      const block = text.match(new RegExp(`// ?ANCHOR: ${anchor}\\n([\\s\\S]*?)// ?ANCHOR_END: ${anchor}`));
      return (block?.[1] ?? "").replace(/^.*\/\/ ?ANCHOR.*\n/gm, "").trimEnd();
    }
  },

  mkdocs(course, { read }) {
    const lessons = [];
    const walk = (items, parents) => items.forEach((item) => {
      for (const [name, value] of Object.entries(item)) {
        if (Array.isArray(value)) walk(value, [...parents, name]);
        else if (/^level10/.test(value)) {
          const file = `courses/${value}`;
          lessons.push({ file, title: `${parents.at(-1)}: ${name}`, text: read(file).replace(/\r/g, "") });
        }
      }
    });
    walk(yaml.load(read("mkdocs.yml").replace(/!!python\S*/g, "")).nav, []);
    return lessons;
  },

  gitbook(course, { read }) {
    return [...read("SUMMARY.md").matchAll(/^\s*\* \[(.+?)\]\((.+?)\)/gm)]
      .filter(([, , file]) => !/^(gb-readme|contributing|template)\.md$/.test(file))
      .map(([, title, file]) => ({ file, title, text: read(file).replace(/^\{%.*%\}$/gm, "") }));
  },

  notebooks(course, { files, read }) {
    return [...files].filter((f) => course.pick.test(f)).sort(natural).map((file) => {
      const text = notebook(read(file)).replace(/<!--(NAVIGATION|BOOK_INFORMATION)-->[\s\S]*?(\n\n|$)/g, "");
      return { file, title: headingOf(text, file), text };
    });
  },

  jupyterbook(course, { files, read }) {
    const lessons = [];
    const { parts } = yaml.load(read("jupyter-book/_toc.yml"));
    for (const { caption, chapters } of parts) {
      const add = ({ file: name, sections }) => {
        const page = name.replace(/^python_scripts\//, "notebooks/");
        const file = page.startsWith("notebooks/") ? `${page}.ipynb` : `jupyter-book/${name}.md`;
        // Quizzes and slides run on the course's own site only, and index pages just list their parts.
        if (caption && files.has(file) && !/_index$|quiz|appendix|\/toc$/.test(name)) {
          let text = file.endsWith(".ipynb") ? notebook(read(file)) : read(file);
          const id = text.match(/youtube(?:-nocookie)?\.com\/embed\/([\w-]{11})/)?.[1];
          text = text.replace(/<iframe[\s\S]*?<\/iframe>/g, "").replace(/^To navigate in the slides[\s\S]*?full-screen mode\.$/m, "")
            .replace(/^```\{(\w+)\}([^\n]*)\n([\s\S]*?)^```$/gm, (_, kind, label, body) =>
              (/note|tip|warning|admonition|caution|important/.test(kind) ? `<aside class="note">\n\n**${label.trim() || kind[0].toUpperCase() + kind.slice(1)}**\n\n${body}\n\n</aside>` : ""))
            .replace(/<div class="admonition[^>]*>\s*<p class="[^>]*>(.*?)<\/p>/g, '<aside class="note">\n<strong>$1</strong>').replace(/<\/div>/g, "</aside>");
          lessons.push({ file, title: headingOf(text, name).replace(/\p{Extended_Pictographic}/gu, "").trim(), text, videoUrl: id && video(id) });
        }
        sections?.forEach(add);
      };
      chapters.forEach(add);
    }
    return lessons.filter((l) => !/^concluding|table of contents/i.test(l.title));
  },
};

function notebook(json) {
  return JSON.parse(json).cells.map(({ cell_type: type, source, outputs = [] }) => {
    const text = [source].flat().join("");
    if (type === "markdown") return text;
    if (type !== "code" || !text.trim()) return "";
    const printed = outputs.map((o) => [o.text ?? o.data?.["text/plain"] ?? ""].flat().join("")).join("").trimEnd();
    return `\`\`\`python\n${text}\n\`\`\`${printed ? `\n\n\`\`\`text\n${printed}\n\`\`\`` : ""}`;
  }).join("\n\n");
}

// ---------------------------------------------------------------- Build

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const index = [];
const sources = new Set();
const images = new Set();

// Every course is read before any is converted, because lessons link to each other's courses.
const loaded = new Map();
for (const course of courses.filter((c) => c.format !== "links")) {
  const root = path.join(clones, course.repo.replace("/", "_"));
  const git = (...args) => execFileSync("git", ["-C", root, "-c", "core.quotePath=false", ...args], { encoding: "utf8", maxBuffer: 1 << 28 });
  const source = { repo: course.repo, commit: git("rev-parse", "HEAD").trim(), files: new Set(git("ls-tree", "-r", "--name-only", "HEAD").split("\n")), root };
  source.read = (file) => (fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file), "utf8") : git("show", `HEAD:${file}`));
  if (course.format === "webdev") source.link = (href) => (href.startsWith("/") ? `https://web.dev${href}` : href);
  if (course.format === "huggingface") source.link = (href) => (href.startsWith("/") ? `https://huggingface.co${href}` : href.startsWith("http") ? href : new URL(href, `${course.url}/`).href);
  if (course.format === "carpentries") source.link = (href) => (/^[\w./-]+\.(md|html)/.test(href) ? new URL(href.replace(/^(\.\.\/)*(episodes|learners)\//, "").replace(/\.md/, ".html"), course.url).href : href);
  const found = formats[course.format](course, source);
  source.lessonUrl = lessonLinks(course, source, found);
  allLinks.push(source.lessonUrl);
  loaded.set(course, { source, found });
}

for (const course of courses) {
  const { slug, title, category, provider, licence, url, description } = course;
  let lessons;
  if (course.format === "links") {
    lessons = course.lessons.map(([name, link]) => ({
      key: link,
      title: name,
      notes: `<p>You read this lesson on the original site of “${escape(title)}”. It opens in a new tab.</p><p><a class="btn btn-primary" href="${escape(link)}" target="_blank" rel="noopener noreferrer">Open the lesson</a></p>`,
    }));
  } else {
    const { source, found } = loaded.get(course);
    sources.add(`gh/${course.repo}/${source.commit}/`);
    lessons = found.map(({ file, title: name, text, videoUrl }) => ({
      key: file,
      title: name,
      videoUrl,
      notes: toHtml(text, { source, dir: path.posix.dirname(file), math: course.math, images }),
    }));
  }

  // A few source pages hold nothing but a heading.
  lessons = lessons.filter((l) => l.videoUrl || l.notes.replace(/<[^>]*>/g, "").trim().length >= 40);
  const data = {
    id: uuid(slug),
    title,
    category,
    provider,
    description,
    credit: `Adapted from “${title}” by ${provider}, used under ${licence}. Changed: laid out as lessons for Edlumio.`,
    sourceUrl: url,
    lectures: lessons.map((l) => ({ id: uuid(`${slug} ${l.key}`), title: l.title.replace(/\s+/g, " ").slice(0, 150), notes: l.notes, videoUrl: l.videoUrl || null })),
  };
  const json = JSON.stringify(data);
  const version = createHash("sha256").update(json).digest("hex").slice(0, 16);
  fs.writeFileSync(path.join(out, `${slug}.json`), json);
  index.push({ id: data.id, file: `${slug}.json`, version });
  const empty = data.lectures.filter((l) => l.notes.replace(/<[^>]*>/g, "").trim().length < 40 && !l.videoUrl);
  console.log(`${slug}: ${data.lectures.length} lessons, ${Math.round(json.length / 1024)} KB, longest ${Math.round(Math.max(...data.lectures.map((l) => l.notes.length)) / 1024)} KB${empty.length ? `, EMPTY: ${empty.map((l) => l.title).join("; ")}` : ""}`);
}

fs.writeFileSync(path.join(out, "index.json"), `${JSON.stringify(index, null, 2)}\n`);
for (const image of images) {
  const set = image.match(/^https:\/\/cdn\.edlumio\.com\/(hf\/datasets\/[^/]+\/[^/]+\/)/);
  if (set) sources.add(set[1]);
}
fs.writeFileSync(path.resolve(import.meta.dirname, "../backend/src/image-sources.json"), `${JSON.stringify([...sources].sort(), null, 2)}\n`);
fs.writeFileSync("/tmp/images.txt", [...images].join("\n"));
