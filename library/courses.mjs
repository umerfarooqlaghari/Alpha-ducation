// The open courses in the library. Text of each course comes from its own repository, except for the
// "links" courses, whose chapters open on the original site.
const MS = "microsoft/";
const WEB = "https://web.dev/learn/";
const HF = "https://huggingface.co/learn/";
const BY = "CC BY 4.0";
const TEXTBOOKS = "https://biz.libretexts.org/";

const site = (base, list) => list.trim().split("\n").map((line) => {
  const at = line.lastIndexOf(" | ");
  return [line.slice(0, at).trim(), base + line.slice(at + 3).trim()];
});

const webdev = (slug, title, category, description) => ({
  slug: `learn-${slug}`, title, category, provider: "Google web.dev", licence: BY, url: WEB + slug,
  repo: "GoogleChrome/web.dev", format: "webdev", path: slug, description,
});
const carpentries = (repo, title, category, provider, description, extra = {}) => ({
  slug: repo.split("/")[1], title, category, provider, licence: BY, repo, format: "carpentries",
  url: `https://${repo.split("/")[0]}.github.io/${repo.split("/")[1]}/`, description, ...extra,
});
const microsoft = (name, title, category, pick, description, extra = {}) => ({
  slug: name.toLowerCase(), title, category, provider: "Microsoft", licence: "MIT License", repo: MS + name,
  url: `https://github.com/${MS}${name}`, format: "readmes", pick, description, ...extra,
});
const huggingface = (repo, page, title, dir, description, licence = "Apache License 2.0") => ({
  slug: page, title, category: "Data science", provider: "Hugging Face", licence, repo: `huggingface/${repo}`,
  url: HF + page, format: "huggingface", path: `${dir}/en`, description,
});
const links = (slug, title, category, provider, url, lessons, description, licence = BY) => ({
  slug, title, category, provider, licence, url, format: "links", lessons, description,
});

export const courses = [
  // Design
  webdev("design", "Learn Responsive Design", "Design", "Design pages that work on every screen, from phones to wide monitors. Covers layouts, typography, images, themes and patterns that adapt to the reader."),
  webdev("accessibility", "Learn Accessibility", "Design", "Build websites and web apps that everyone can use, including people who rely on screen readers, keyboards or high contrast. Ends with how to test your own work."),
  links("graphic-design-and-print", "Graphic Design and Print Production Fundamentals", "Design", "BCcampus", "https://opentextbc.ca/graphicdesign/", site("https://opentextbc.ca/graphicdesign/chapter/", `
1.1 Introduction | chapter-1/
1.2 William Morris and the Arts & Crafts Movement | chapter-2/
1.3 Deutscher Werkbund | chapter-3/
1.4 Bauhaus | chapter-4/
1.5 Dada | chapter-5/
1.6 International Typographic Style | 1-6-its/
1.7 Late Modern: New York Style | 1-7-late-modern/
1.8 Post Modern | 1-8-post-modern/
1.9 Summary | chapter-6/
2.1 Introduction | 2-1-introduction/
2.2 Design Research and Concept Generation | 2-2-design-research-and-concept-generation/
2.3 Define | 4-2-step-1-define/
2.4 Research | 2-4-research/
2.5 Develop Concepts | 2-5-concept-development/
2.6 Implement Solutions | 2-6-solution-implementation/
2.7 Summary | 2-7-summary/
3.1 Introduction | 3-1-introduction/
3.2 Visual Elements | 3-2-visual-elements-basic-things-that-can-be-seen/
3.3 Compositional Principles | 3-3-compositional-principles-strategies-for-arranging-things-better/
3.4 Organizational Principles | 3-3-organizational-principles/
3.5 Summary | summary/
4.1 Introduction | 4-1-introduction/
4.2 Colour Science | colour-science/
4.3 Measuring Devices | 4-3-measuring-devices/
4.4 Lab Colour Space and Delta E Measurements | 4-4-lab-colour-space-and-delta-e-measurements/
4.7 Profile Creation | 4-7-profile-creation/
4.9 A Review of the Profile Classes | 4-9-a-review-of-the-profile-classes/
4.12 Summary | 4-12-summing-up-the-colour-management-equation/
5.1 Introduction | introduction/
5.2 Raster Image Processing | 5-2-raster-image-processing/
5.3 Colour | 5-3-colour/
5.4 Trapping | 5-4-trapping/
5.5 Transparency | 5-5-transparency/
5.6 Imposition | 5-6-imposition/
5.7 Preflight | 5-7-preflight/
5.8 Summary | 5-8-summary/
6.1 Introduction | 6-1-introduction/
6.2 Inkjet | 6-2-inkjet/
6.3 Electrophotography | 6-3-electrophotography/
6.4 Electrophotographic Process | 6-4-electrophotographic-process/
6.5 Paper Basics | 6-5-paper-basics/
6.6 Page Description Languages | 6-6-page-description-languages-pdl/
6.7 Variable Data Printing | 6-7-variable-data-printing/
6.8 Summary | 6-7-summary/
7.1 Introduction | 305/
7.2 E-commerce for Print Manufacturing | 7-2-e-commerce-for-print-manufacturing/
7.3 Web2print Strategies and Goals | 7-3-strategy/
7.4 Implementation and Workflow Considerations | 7-4-implementation/
7.5 Summary | 7-5-summary/`), "How a design goes from idea to printed page: design history, research and concepts, composition, colour management, pre-press and printing methods. Written in 2015, so check the software it names."),
  links("user-centered-design", "User-Centered Design Workbook", "Design", "Lauren Liss, Northwestern University", "https://openbooks.library.northwestern.edu/uxdesign/", site("https://openbooks.library.northwestern.edu/uxdesign/chapter/", `
What is User-Centered Design? | 401ch1/
Activity: Five whys | activity-five-whys/
Activity: Dot Voting | activity-dot-voting/
The User-Centered Design Mindset | 401ch2/
Activity: Collaboration Contract | activity-collaboration-contract/
Activity: Assumptions Discovery Worksheet | activity-assumptions-discovery-worksheet/
Activity: Desirable, Feasible, Viable Assessment | activity-desirable-feasible-viable-assessment/
User Research | module-3/
Sample: User Research Plan | sample-user-research-plan/
Narrative & Storytelling | 401ch4/
Sketching | 401ch5/
Prototyping | 401ch6/
Sample: Design Critique Framework | sample-design-critique-framework/
Information Architecture | 401ch7/
Activity: User Flow Worksheet | activity-user-flow-worksheet/
Visual Design | 401ch8/
User Interface Design | 464ch1/
User Interface Research | 464ch2/
Project Scope and User Stories | 464ch3/
UI Flows and Common Patterns | 464ch4/
Emotional Design | 464ch5/
Data and Interaction Design | 464ch6/
Design Systems | 464ch7/
Decision-Making and Choice Architecture | chapter-8-decision-making-and-choice-architecture/
Accessibility Evaluation and Usability Testing | 464ch9/`), "Learn to design around real people: user research, sketching, prototyping, information architecture and interface design, with worksheets to try each method yourself."),
  links("web-design-primer", "Web Design Primer", "Design", "Richard Adams and Ahmed Sagarwala", "https://pressbooks.library.torontomu.ca/webdesign/", site("https://pressbooks.library.torontomu.ca/webdesign/chapter/", `
Introduction | chapter-1/
Files and Links | chapter-2-files-and-links/
HTML | chapter-3-styles/
The Semantic Web | chapter-4-semantics/
Styles and CSS | chapter-5-css-forms/
Image Optimization | chapter-6-image-optimization/
Video | chapter-8-animation/
Animation | chapter-9-animation/
JavaScript | chapter-10-javascript/
JavaScript Libraries | chapter-11-javascript-libraries/
Uploading Content to a Web Server | chapter-12-uploading-content-to-a-web-server/
eBook Formats | chapter-13-ebook-formats/
eBook Production | chapter-14-ebook-production/
Digital Photography for Web and Cross-Media | chapter-15-digital-photography-for-web-and-cross-media/
Photoshop for Web and Cross-Media | chapter-16-photoshop-for-web-and-cross-media/
Apps for iOS | chapter-17-apps-for-ios/`), "A first course in making websites and ebooks, from HTML and CSS to images, video, animation and publishing. Written in 2018, so some tools have changed."),
  links("communication-and-web-design", "Communication and Web Design", "Design", "Anna Daly", "https://idaho.pressbooks.pub/commandwebdesign/", site("https://idaho.pressbooks.pub/commandwebdesign/chapter/", `
Introduction to Web Design and Digital Communication | chapter-1-introduction-to-web-design-digital-communication/
Principles of Visual Design | chapter-2-principles-of-visual-design-crap-mood-boards/
Site Structure & Navigation Planning | __unknown__/
Writing for the Web | __unknown__-2/
HTML Basics | __unknown__-3/
CSS Basics & Text Styling | __unknown__-4/
Responsive Design | __unknown__-5/
SEO | chapter-8-seo-peer-review/
Styling & Branding | __unknown__-6/
Accessibility & Usability | chapter-10-accessibility-usability/
The Power of Multimedia in Communication | __unknown__-7/
Forms & Interactivity | __unknown__-8/`), "Where good communication meets web design: visual principles, site structure, writing for the web, branding, search and accessibility."),

  // Marketing
  links("foundations-in-digital-marketing", "Foundations in Digital Marketing", "Marketing", "Rochelle Grayson, BCcampus", "https://opentextbc.ca/foundationsdigitalmarketing/", site("https://opentextbc.ca/foundationsdigitalmarketing/chapter/", `
Introduction to Digital Marketing | introduction-to-digital-marketing/
Fundamentals of Storytelling | fundamentals-of-storytelling/
Visual Storytelling | visual-storytelling/
Visual Language & Sketchnoting | visual-language-and-sketchnoting/
Target Market and Audiences | target-market-and-audiences/
Customer Personas | customer-personas/
Customer Journey Mapping | customer-journey/
A Lead Generation Framework | a-lead-generation-framework/
Content Marketing | content-marketing/
Search Engine Optimization (SEO) | search-engine-optimization/
Website and Landing Page Optimization | website-and-landing-page-optimization/
Paid Advertising and Search Engine Marketing | paid-advertising-search-engine-marketing/
Social Media Marketing | social-media-marketing/
Mobile Marketing | mobile-marketing/
Email Marketing | email-marketing/
A/B Testing | a-b-testing/
Attribution | attribution/
Conversion Rate Optimization | conversion-rate-optimization/
Digital Marketing Analytics and Calculations | digital-marketing-analytics-and-calculations/
Future Digital Marketing Trends | future-digital-marketing-trends/`), "Plan and run digital marketing from start to finish: finding your audience, telling a story, SEO, ads, social, email, and measuring what works."),
  links("principles-of-marketing", "Principles of Marketing", "Marketing", "Lumen Learning", `${TEXTBOOKS}Bookshelves/Marketing/Principles_of_Marketing_(Lumen)`, site(`${TEXTBOOKS}Bookshelves/Marketing/Principles_of_Marketing_(Lumen)/`, `
What Is Marketing? | 01%3A_What_Is_Marketing
Marketing Function | 02%3A_Marketing_Function
Segmentation and Targeting | 03%3A_Segmentation_and_Targeting
Marketing Strategy | 04%3A_Marketing_Strategy
Ethics and Social Responsibility | 05%3A_Ethics_and_Social_Responsibility
Marketing Information and Research | 06%3A_Marketing_Information_and_Research
Consumer Behavior | 07%3A_Consumer_Behavior
Positioning | 08%3A_Positioning
Branding | 09%3A_Branding
Product Marketing | 10%3A_Product_Marketing
Pricing Strategies | 11%3A_Pricing_Strategies
Place: Distribution Channels | 12%3A_Place-_Distribution_Channels
Promotion: Integrated Marketing Communication | 13%3A_Promotion-_Integrated_Marketing_Communication_(IMC)
Marketing Globally | 14%3A_Marketing_Globally
Marketing Plan | 15%3A_Marketing_Plan`), "The core ideas of marketing, from understanding customers and positioning a product to pricing, distribution, promotion and writing a marketing plan."),
  links("maintaining-an-online-presence", "Maintaining an Online Presence", "Marketing", "Camosun College", "https://pressbooks.bccampus.ca/onlinepresence/", site("https://pressbooks.bccampus.ca/onlinepresence/chapter/", `
Problem-Solving Approach to Design | problemsolving/
Online Privacy | onlineprivacy/
Online Privacy Decisions | online-privacy-decisions/
Case Study: The Cost of a Poor Online Presence | casestudy-costpoorcommunication/
Navigating the AI Landscape: Avoiding "AI Slop" | navigating-the-ai-landscape-avoiding-ai-slop/
Design Patterns | designpatters/
Image formats | imageformats/
Using Design Thinking in Graphic Design Creation | graphicdesignthinking/
Content Strategy | contentstrategy/
What is a website? | whatweb/
Website Design Interface and Patterns | webpatterns/
Content Audits | contentaudits/
Build a Community | community/
Owned, Paid and Earned Marketing | ope/
Policies & Terms of Use | understandingteamdynamics/
Key Performance Indicators | kpi/
Meta | meta/
LinkedIn | linkedin/
Social Media Integration | integration/`), "Look after a business online: content strategy, website and graphic design basics, social channels, privacy, and measuring results."),

  // Finance
  links("corporate-finance", "Corporate Finance", "Finance", "Kenneth S. Bigel, Touro University", "https://pressbooks.pub/tourocorporatefinance/", site("https://pressbooks.pub/tourocorporatefinance/chapter/", `
Review of The Time Value of Money | 0-1-chapter-zero-learning-outcomes-2/
Capital Budgeting | 1-0-chapter-one-learning-outcomes-2/
Advanced Capital Budgeting | 2-1-chapter-two-learning-outcomes-2/
The Cost of Capital | chapter-3-learning-objectives-2/
Leasing | chapter-four-learning-outcomes-2/
Financial Leverage | 5-1-chapter-five-learning-outcomes-2/
Capital Structure Theory | 6-1-chapter-six-learning-outcomes-2/
Dividends and Capital Structure | 7-1-chapter-seven-learning-objectives-2/
Horizontal Capital Structure | 8-1-chapter-8-learning-outcomes-2/
Short-Term Corporate Financial Management | 9-1-chapter-9-learning-outcomes-2/
Operating Leverage | 10-1-chapter-ten-learning-outcomes-2/`), "How companies decide what to invest in and how to pay for it: capital budgeting, the cost of capital, leverage, dividends and managing cash. Includes worked problems."),
  links("managerial-accounting-video", "Principles of Managerial Accounting with Videos", "Finance", "Patricia Goedl, University of Cincinnati", "https://ucincinnatipress.pressbooks.pub/principlesaccounting/", site("https://ucincinnatipress.pressbooks.pub/principlesaccounting/chapter/", `
Managerial Accounting and Cost Concepts | managerial-accounting-and-cost-concepts/
Job-order Costing | job-order-costing/
Process Costing | process-costing/
Cost Volume Profit (CVP) Analysis | cost-volume-profit-cvp-analysis/
Segmented Income Reporting | segmented-income-reporting/
Budgeting | budgeting/
Flexible Budgeting and Performance Evaluation | chapter-1/
Standard Costs and Variance Analysis | standard-costs-and-variances/
Decentralized Performance Evaluation | decentralized-performance-evaluation/
Differential Decision Making | differential-decision-making/
Capital Budgeting Decision Making | capital-budgeting-decision-making/`), "Accounting for people who run things. Short videos work through costing, budgeting, break-even and variance problems alongside the text."),
  links("accounting-for-managers", "Accounting for Managers", "Finance", "Lumen Learning", `${TEXTBOOKS}Bookshelves/Accounting/Accounting_for_Managers_(Lumen)`, site(`${TEXTBOOKS}Bookshelves/Accounting/Accounting_for_Managers_(Lumen)/`, `
Whole Numbers, Fractions, Decimals, Percents and Problem Solving | 01%3A_Whole_Numbers_Fractions_Decimals_Percents_and_Problem_Solving
Calculations and Solving Equations | 02%3A_Calculations_and_Solving_Equations
Accounting Theory | 03%3A_Accounting_Theory
Financial Statements of Business Organizations | 04%3A_Financial_Statements_of_Business_Organizations
Managerial Accounting in Business | 05%3A_Managerial_Accounting_in_Business
Cost Behavior Patterns | 06%3A_Cost_Behavior_Patterns
Costing Methods | 07%3A_Costing_Methods
Cost Volume Profit Analysis | 08%3A_Cost_Volume_Profit_Analysis
Operating Budgets | 09%3A_Operating_Budgets
Cost Variance Analysis | 10%3A_Cost_Variance_Analysis
Relevant Revenues and Costs | 11%3A_Relevant_Revenues_and_Costs
Managerial Decisions | 12%3A_Managerial_Decisions
Statement of Cash Flows | 13%3A_Statement_of_Cash_Flows
Performance Evaluation in Organizations | 14%3A_Performance_Evaluation_in_Organizations
Capital Budgeting Decisions | 15%3A_Capital_Budgeting_Decisions`), "Starts with basic business maths, then shows managers how to read financial statements, set budgets and use costs to make decisions."),
  links("managerial-accounting", "Principles of Managerial Accounting", "Finance", "Christine Jonick, University of North Georgia", "https://oer.galileo.usg.edu/business-textbooks/8/", [["Read the textbook", "https://oer.galileo.usg.edu/business-textbooks/8/"]], "A complete textbook on job and process costing, cost-volume-profit analysis, budgets, standard costs and capital decisions.", "CC BY-SA 4.0"),

  // Business
  links("project-management", "Project Management", "Business", "Adrienne Watt, BCcampus", "https://opentextbc.ca/projectmanagement/", site("https://opentextbc.ca/projectmanagement/chapter/", `
Project Management: Past and Present | chapter-1-project-management-in-industry-project-management/
Project Management Overview | chapter-2-what-is-a-project-project-management/
The Project Life Cycle (Phases) | chapter-3-the-project-life-cycle-phases-project-management/
Framework for Project Management | chapter-4-framework-for-project-management-project-management/
Stakeholder Management | chapter-5-project-stakeholders-project-management/
Culture and Project Management | chapter-6-culture-and-project-management-project-management/
Project Initiation | chapter-7-project-initiation-project-management/
Overview of Project Planning | chapter-8-overview-of-project-planning-project-management/
Scope Planning | chapter-9-scope-planning-project-management/
Project Schedule Planning | chapter-10-project-schedule-planning-project-management/
Resource Planning | chapter-11-resource-planning-project-management/
Budget Planning | chapter-12-budget-planning-project-management/
Procurement Management | chapter-13-procurement-management-project-management/
Quality Planning | chapter-14-quality-planning-project-management/
Communications Planning | chapter-15-communications-planning-project-management/
Risk Management Planning | chapter-16-risk-management-planning-project-management/
Project Implementation Overview | chapter-17-project-implementation-overview-project-management/
Project Completion | chapter-18-project-completion-project-management/
Celebrate! | chapter-19-celebrate-project-management/`), "Take a project from first idea to finish: scope, schedule, people, budget, risk and closing it well."),
  links("principles-of-management", "Principles of Management", "Business", "Lumen Learning", `${TEXTBOOKS}Courses/Lumen_Learning/Principles_of_Management_(Lumen)`, site(`${TEXTBOOKS}Courses/Lumen_Learning/Principles_of_Management_(Lumen)/`, `
Introduction to Management | 01%3A_Introduction_to_Management
History of Management | 02%3A_History_of_Management
Planning and Mission | 03%3A_Planning_and_Mission
Environments and Strategic Management | 04%3A_Environments_and_Strategic_Management
Decision Making | 05%3A_Decision_Making
Organizational Structures | 06%3A_Organizational_Structures
Human Resource Management | 07%3A_Human_Resource_Management
Groups, Teams, and Teamwork | 08%3A_Groups_Teams_and_Teamwork
Culture and Diversity | 09%3A_Culture_and_Diversity
Leadership | 10%3A_Leadership
Motivation | 11%3A_Motivation
The Individual and the Organization | 12%3A_The_Individual_and_the_Organization
Ethics in Business | 13%3A_Ethics_in_Business
Communication | 14%3A_Communication
Control | 15%3A_Control
Globalization and Business | 16%3A_Globalization_and_Business`), "What managers do and how to do it well: planning, decisions, structure, hiring, teams, leadership and motivation."),
  links("business-communication", "Business Communication Skills for Managers", "Business", "Lumen Learning", `${TEXTBOOKS}Bookshelves/Business/Business_English_and_Communication/Business_Communication_Skills_for_Managers_(Lumen)`, site(`${TEXTBOOKS}Bookshelves/Business/Business_English_and_Communication/Business_Communication_Skills_for_Managers_(Lumen)/`, `
Communicating in Business | 01%3A_Communicating_in_Business
Writing in Business | 02%3A_Writing_in_Business
Written Communication | 03%3A_Written_Communication
Research | 04%3A_Research
Visual Media | 05%3A_Visual_Media
Reports | 06%3A_Reports
Public Speaking | 07%3A_Public_Speaking
Developing and Delivering Business Presentations | 08%3A_Developing_and_Delivering_Business_Presentations
Communicating Through Technology | 09%3A_Communicating_Through_Technology
Social Media | 10%3A_Social_Media
Communicating Different Messages | 11%3A_Communicating_Different_Messages
Collaboration In And Across Teams | 12%3A_Collaboration_In_And_Across_Teams
Social Diversity in the Workplace | 13%3A_Social_Diversity_in_the_Workplace
Finding a Job | 14%3A_Finding_a_Job
Recruiting and Selecting New Employees | 15%3A_Recruiting_and_Selecting_New_Employees`), "Write, present and collaborate clearly at work, from emails and reports to public speaking and hiring."),

  // Development
  webdev("html", "Learn HTML", "Development", "HTML from the ground up: document structure, text, links, lists, tables, forms, images, audio and video, all with accessibility built in."),
  webdev("css", "Learn CSS", "Development", "Style web pages with confidence. Covers the box model, selectors, the cascade, colour, flexbox, grid, animation and more."),
  links("learn-javascript", "Learn JavaScript", "Development", "Google web.dev", `${WEB}javascript`, site(`${WEB}javascript/`, `
Welcome to Learn JavaScript! | welcome
Introduction to JavaScript | introduction
Data types and structures | data-types
Numbers | data-types/number
Strings | data-types/string
Booleans | data-types/boolean
Null and undefined values | data-types/null-undefined
BigInt | data-types/bigint
Symbols | data-types/symbol
Variables | data-types/variable
Comparison operators | comparison
Control flow | control-flow
Introduction to functions | functions
Function expressions | functions/function-expressions
The "new" keyword | functions/new
The "return" keyword | functions/return
The "this" keyword | functions/this
Introduction to objects | objects
Property accessors | objects/property-accessors
Prototypal inheritance | objects/prototypal-inheritance
Property descriptors | objects/property-descriptors
Indexed collections | collections/indexed
Keyed collections | collections/keyed
Introduction to classes | classes
Extend classes | classes/extends
Class fields and methods | classes/class-fields
Static initialization blocks | classes/static-initialization-blocks
Appendix | appendix`), "The JavaScript language in depth: data types, control flow, functions, objects, collections and classes."),
  webdev("forms", "Learn Forms", "Development", "Build forms people can finish without frustration: the right fields, clear validation, accessibility, security, addresses and payments."),
  links("learn-performance", "Learn Performance", "Development", "Google web.dev", `${WEB}performance`, site(`${WEB}performance/`, `
Welcome to Learn Performance! | welcome
Why speed matters | why-speed-matters
General HTML performance considerations | general-html-performance
Understanding the critical path | understanding-the-critical-path
Optimize resource loading | optimize-resource-loading
Assist the browser with resource hints | resource-hints
Image performance | image-performance
Video performance | video-performance
Optimize web fonts | optimize-web-fonts
Code-split JavaScript | code-split-javascript
Lazy load images and iframe elements | lazy-load-images-and-iframe-elements
Prefetching, prerendering, and service worker precaching | prefetching-prerendering-precaching
An overview of web workers | web-worker-overview
A concrete web worker use case | web-worker-demo`), "Make websites load fast: the critical path, images, video, fonts, splitting code and loading things only when they're needed."),
  webdev("pwa", "Learn Progressive Web Apps", "Development", "Turn a website into an app people can install and use offline. Covers service workers, caching, storage, installation and device features."),
  links("learn-testing", "Learn Testing", "Development", "Google web.dev", `${WEB}testing`, site(`${WEB}testing/`, `
Welcome to Learn Testing | welcome
What testing is | get-started/what-testing-is
Where tests run | get-started/where-tests-run
The testing environment | get-started/testing-environment
Types of automated testing | get-started/test-types
What to test and your approach | get-started/what-to-test
Component testing in practice | get-started/component-testing
Static analysis | get-started/static-analysis
Tools of the trade | assertions/tools
Appendix | appendix`), "What automated tests are, which kinds to write, where they run, and how to decide what's worth testing."),
  webdev("images", "Learn Images", "Development", "Put the right image on every screen: formats, compression, responsive images, and automating it all."),
  webdev("privacy", "Learn Privacy", "Development", "Build sites that respect the people who use them: collecting less data, third parties, encryption and fingerprinting."),
  microsoft("Web-Dev-For-Beginners", "Web Development for Beginners", "Development", /^([1-8]-[^/]+\/(?!api\/|solution|start)[^/]+|9-chat-project)\/README\.md$/, "Learn HTML, CSS and JavaScript by building: a terrarium, a typing game, a browser extension, a space game and a banking app."),
  microsoft("Security-101", "Security 101", "Development", /^\d\.\d .*\.md$/, "The basics of cybersecurity for everyone: risk, zero trust, identity, networks, operations, apps, infrastructure, data and AI.", { licence: "CC0 1.0 (public domain)" }),
  microsoft("Mastering-GitHub-Copilot-for-Paired-Programming", "Mastering GitHub Copilot", "Development", /^(?!images)[^/]+\/README\.md$/, "Practical projects that teach you to program alongside GitHub Copilot, from the first prompt to agents. You need a GitHub Copilot account.", { slug: "mastering-github-copilot", first: ["Getting-Started-with-GitHub-Copilot"] }),
  microsoft("IoT-For-Beginners", "IoT for Beginners", "Development", /^\d-[^/]+\/lessons\/[^/]+\/README\.md$/, "Follow food from farm to table with connected devices: sensors, the cloud, location tracking, image recognition and voice. Some lessons need hardware."),
  microsoft("xr-development-for-beginners", "XR Development for Beginners", "Development", /^\d-[^/]+\/(\d-[^/]+\/)?README\.md$/, "Build virtual and mixed reality apps with Unity, from core ideas and comfort to C#, interactions and publishing. Last updated in 2022."),
  carpentries("swcarpentry/git-novice", "Version Control with Git", "Development", "Software Carpentry", "Track changes, go back in time, and work with others without losing anything, using Git and GitHub."),
  carpentries("swcarpentry/shell-novice", "The Unix Shell", "Development", "Software Carpentry", "Use the command line to find your way around files, combine small tools, repeat work with loops, and write scripts."),
  carpentries("carpentries-incubator/docker-introduction", "Introduction to Containers with Docker and Podman", "Development", "The Carpentries Incubator", "Run and build containers so software works the same way on every computer."),
  { slug: "comprehensive-rust", title: "Comprehensive Rust", category: "Development", provider: "Google", licence: "CC BY 4.0 (text) and Apache License 2.0 (code)", repo: "google/comprehensive-rust", url: "https://google.github.io/comprehensive-rust/", format: "mdbook", description: "The Rust course used by the Android team at Google: the language in full, then Android, Chromium, bare-metal and concurrent programming." },
  { slug: "school-of-sre", title: "School of SRE", category: "Development", provider: "LinkedIn", licence: BY, repo: "linkedin/school-of-sre", url: "https://linkedin.github.io/school-of-sre/", format: "mkdocs", description: "What site reliability engineers need to know: Linux, networking, databases, systems design, monitoring, security, containers and CI/CD." },
  { slug: "learn-go-with-tests", title: "Learn Go with Tests", category: "Development", provider: "Chris James", licence: "MIT License", repo: "quii/learn-go-with-tests", url: "https://github.com/quii/learn-go-with-tests", format: "gitbook", description: "Learn the Go language and test-driven development at the same time, one small test after another." },
  { slug: "whirlwind-tour-of-python", title: "A Whirlwind Tour of Python", category: "Development", provider: "Jake VanderPlas", licence: "CC0 1.0 (public domain)", repo: "jakevdp/WhirlwindTourOfPython", url: "https://github.com/jakevdp/WhirlwindTourOfPython", format: "notebooks", pick: /^(0\d|1[0-6])-.*\.ipynb$/, description: "A quick tour of Python for people who have programmed in another language. Last updated in 2017." },

  // Data science
  microsoft("ML-For-Beginners", "Machine Learning for Beginners", "Data science", /^\d-[^/]+\/\d-[^/]+\/README\.md$/, "Classic machine learning with Python and Scikit-learn: regression, classification, clustering, language, time series and reinforcement learning.", { math: true }),
  microsoft("Data-Science-For-Beginners", "Data Science for Beginners", "Data science", /^\d-[^/]+\/\d\d-[^/]+\/README\.md$/, "What data science is and how it's done: ethics, statistics, databases, Python, charts, and working in the cloud.", { math: true }),
  microsoft("AI-For-Beginners", "AI for Beginners", "Data science", /^lessons\/(1-Intro|2-Symbolic|[3-7]-[^/]+\/\d\d-[^/]+|7-Ethics)\/README\.md$/, "Artificial intelligence from symbolic methods to neural networks, computer vision, language models and ethics.", { math: true }),
  microsoft("generative-ai-for-beginners", "Generative AI for Beginners", "Data science", /^\d\d-[^/]+\/README\.md$/, "Build applications with large language models: prompts, chat, search, images, function calling, security, retrieval and fine-tuning."),
  microsoft("ai-agents-for-beginners", "AI Agents for Beginners", "Data science", /^\d\d-[^/]+\/README\.md$/, "Design and build AI agents: tools, planning, retrieval, multiple agents, trust, memory and running them in production."),
  huggingface("course", "llm-course", "LLM Course", "chapters", "Large language models and natural language processing with the Hugging Face libraries, from using a model to training and sharing your own."),
  huggingface("agents-course", "agents-course", "AI Agents Course", "units", "Understand, use and build AI agents with smolagents, LlamaIndex and LangGraph, ending with a project of your own."),
  huggingface("deep-rl-class", "deep-rl-course", "Deep Reinforcement Learning Course", "units", "Train agents that learn by trial and error, from Q-learning to policy gradients and PPO, in games and simulations."),
  huggingface("audio-transformers-course", "audio-course", "Audio Course", "chapters", "Use transformers on sound: classify audio, recognise speech, turn text into speech, and build a voice assistant."),
  huggingface("computer-vision-course", "computer-vision-course", "Computer Vision Course", "chapters", "Teach computers to see: image basics, convolutional networks, vision transformers, generative models, video and 3D.", "MIT License"),
  { slug: "scikit-learn-mooc", title: "Machine Learning with scikit-learn", category: "Data science", provider: "Inria", licence: BY, repo: "INRIA/scikit-learn-mooc", url: "https://inria.github.io/scikit-learn-mooc/", format: "jupyterbook", math: true, description: "Predictive modelling in Python taught by the makers of scikit-learn: pipelines, validation, tuning, linear models, trees and ensembles." },
  carpentries("swcarpentry/sql-novice-survey", "Databases and SQL", "Data science", "Software Carpentry", "Ask questions of a database: select, sort, filter, calculate, combine tables, and use SQL from Python and R."),
  carpentries("datacarpentry/spreadsheet-ecology-lesson", "Data Organization in Spreadsheets", "Data science", "Data Carpentry", "Set up spreadsheets so your data stays clean and ready to analyse, and avoid the mistakes almost everyone makes."),
];
