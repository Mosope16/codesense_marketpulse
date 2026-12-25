# CodeSense Frontend Design & Implementation Prompt

Act as a senior frontend engineer and product designer with strong experience building sophisticated developer tools, SaaS dashboards, and AI-powered applications.

Your task is to design and implement a polished, production-quality frontend for **CodeSense**, an AI-powered code review platform.

## 1. Project Overview

CodeSense automates code reviews through GitHub integration and AI-powered code analysis.

The platform:
- Connects to GitHub repositories.
- Detects pull request events through GitHub webhooks.
- Extracts and parses code diffs.
- Uses LLMs to identify bugs, security vulnerabilities, performance issues, and code quality problems.
- Posts review comments to GitHub.
- Provides an interactive code diff viewer with inline AI comments.
- Supports real-time review updates through WebSockets.
- Allows users to configure custom AI review rules.
- Provides analytics for review activity and AI performance.

The frontend must make these capabilities easy to understand and use.

## 2. Technology Stack

Use the following technologies:

- Next.js 14 with App Router.
- React 18.
- TypeScript (strict mode).
- Tailwind CSS.
- shadcn/ui.
- Lucide React.
- Monaco Editor for code diff visualization.
- Recharts for analytics.
- TanStack Query for server state.
- Zustand where shared client state is necessary.
- React Hook Form and Zod for forms and validation.

Do not replace the existing project architecture or introduce unnecessary dependencies.

Inspect the existing repository before making changes. Reuse existing components, utilities, configurations, and shared UI packages wherever possible.

## 3. Design Direction

Create a premium developer-focused interface inspired by the usability of Linear, GitHub, and modern developer platforms.

Visual characteristics:
- Dark-first interface.
- Deep charcoal background (#0B0D10).
- Elevated surfaces (#13171D).
- Subtle borders (#252B35).
- Electric indigo accent (#818CF8).
- Muted green for successful operations.
- Amber for warnings.
- Soft red for critical issues.
- Inter for interface typography.
- JetBrains Mono for code and technical information.

Design principles:
- Minimal but information-rich.
- Excellent visual hierarchy.
- Consistent spacing and typography.
- Subtle transitions and hover effects.
- Avoid excessive gradients, glassmorphism, and unnecessary decoration.
- Use skeleton loaders and meaningful empty states.
- Responsive layouts for desktop, tablet, and mobile.

The application should feel like a professional engineering tool rather than a generic admin template.

## 4. Application Layout

Create a persistent application shell.

### Sidebar navigation

Include:

- CodeSense logo and workspace switcher.
- Overview.
- Repositories.
- Pull Requests.
- Reviews.
- Analytics.
- Review Rules.
- Settings.

At the bottom:
- User profile.
- Workspace information.
- Documentation/help link.

### Top navigation

Include:
- Breadcrumb navigation.
- Global search.
- Notifications.
- GitHub connection status.
- User avatar and dropdown menu.

## 5. Pages to Implement

### A. Overview Dashboard

Create an informative dashboard containing:

**Statistics cards:**
- Connected repositories.
- Total reviews.
- Issues detected.
- Average review duration.

**Main sections:**
- Review activity chart.
- Recent pull requests.
- Recent AI findings.
- Repository activity.
- Review processing status.

Use realistic mock data initially, but structure the application so these components can later consume actual API responses.

### B. Repositories

Create a repository management page.

Features:
- List connected GitHub repositories.
- Repository name and owner.
- Default branch.
- Visibility indicator.
- Last activity.
- Review configuration status.
- Enable/disable automated reviews.
- Repository search and filtering.

Provide an empty state when no repositories are connected, with a prominent GitHub installation action.

### C. Pull Requests

Create a pull request management page.

Display:
- PR title and number.
- Repository.
- Author and avatar.
- Source and target branches.
- Number of changed files.
- Added and deleted lines.
- Review status.
- Creation date.

Include filters for:
- All.
- Awaiting review.
- Reviewing.
- Completed.
- Failed.

### D. Review Details

This is the most important part of the application.

Build a sophisticated code review workspace.

Use a three-column layout:

**Left panel: File Explorer**
- Repository name.
- Pull request information.
- Changed files.
- File status indicators.
- Added and deleted line counts.
- Search files.

**Center panel: Diff Viewer**
- Monaco-based code diff viewer.
- Side-by-side and unified diff modes.
- Syntax highlighting.
- Added, removed, and unchanged lines.
- Inline AI comment indicators.
- Expandable comment threads.
- Line number references.
- File navigation.

**Right panel: AI Review Sidebar**
- Review summary.
- Total findings.
- Severity breakdown.
- Filters for critical, warning, and informational findings.
- Comments grouped by file.
- AI explanations.
- Suggested fixes.
- Confidence indicators.
- Accept and dismiss actions.

Include:
- Review progress indicator.
- Real-time connection status.
- Review completion state.
- Reconnection and error states.

The interface must support live updates through the existing WebSocket architecture.

### E. Analytics

Build an analytics dashboard with:

- Total reviews over time.
- Issues detected by severity.
- AI review accuracy.
- Average review duration.
- Defect detection trends.
- Repository activity.

Include:
- Date range selector.
- Interactive charts.
- Summary statistics.
- Export action.

Use Recharts.

### F. Review Rules

Build a custom AI review rules editor.

Features:
- Enable and disable rules.
- Create custom rules.
- Edit and delete rules.
- Severity configuration.
- Rule categories: Security, Performance, Bugs, Style.
- Drag-and-drop rule ordering.
- Prompt preview.
- Save and reset actions.

Make the editor intuitive for developers who want control over how AI reviews their code.

### G. Installation Wizard

Create a GitHub installation experience.

Steps:
1. Welcome to CodeSense.
2. Connect GitHub.
3. Select repositories.
4. Configure review preferences.
5. Complete installation.

Include clear progress indicators and useful explanatory content.

### H. Settings

Include:
- Account settings.
- Workspace settings.
- GitHub integration.
- Notification preferences.
- AI review configuration.

## 6. Reusable Components

Build reusable components rather than duplicating UI.

Suggested components:

- AppSidebar
- AppHeader
- StatCard
- RepositoryCard
- RepositoryTable
- PullRequestTable
- ReviewStatusBadge
- SeverityBadge
- ReviewActivityChart
- DiffViewer
- ReviewSidebar
- InlineReviewComment
- RealTimeIndicator
- ReviewProgress
- EmptyState
- LoadingSkeleton
- ConfirmationDialog

Use consistent component variants and shared design tokens.

## 7. Data and API Integration

The backend architecture consists of:

- FastAPI API Gateway on port 8000.
- Celery review workers.
- Redis.
- PostgreSQL.
- WebSocket server on port 8001.

Expected API endpoints include:

- POST /api/repos/:owner/:name/prs/:number/review
- GET /api/reviews/:id
- GET /api/reviews/:id/comments
- PATCH /api/comments/:id

WebSocket endpoint:

- ws://localhost:8001/ws/reviews/{reviewId}

Requirements:
- Centralize API requests in a dedicated API client.
- Use environment variables for service URLs.
- Create TypeScript interfaces for API responses.
- Handle loading, error, and empty states.
- Implement WebSocket reconnection with exponential backoff.
- Keep mock data separate from production API integration.
- Do not hardcode API responses inside UI components.

If an endpoint is not implemented yet, use clearly separated mock services.

## 8. UX Requirements

Pay special attention to:

- Responsive behavior.
- Keyboard accessibility.
- Clear loading feedback.
- Toast notifications.
- Form validation.
- Confirmation dialogs for destructive actions.
- Search and filtering.
- Consistent navigation.
- Useful empty states.
- Error boundaries.

Avoid buttons that do nothing. Every visible interactive control should have a meaningful action or an explicitly indicated disabled state.

## 9. Implementation Strategy

Work in phases.

**Phase 1:** Establish design tokens, typography, application shell, sidebar, and header.

**Phase 2:** Implement the overview dashboard, repositories, and pull request pages.

**Phase 3:** Implement the review workspace and Monaco diff viewer.

**Phase 4:** Implement AI review comments, filtering, and WebSocket updates.

**Phase 5:** Implement analytics, review rules, installation wizard, and settings.

**Phase 6:** Connect the frontend to the backend APIs and replace mock services progressively.

**Phase 7:** Test responsiveness, accessibility, component behavior, and production builds.

Do not attempt to build every page in one enormous component. Work incrementally and keep the architecture maintainable.

## 10. Important Instructions

- Inspect the existing repository before implementation.
- Preserve existing backend services and shared packages.
- Do not modify backend logic just to accommodate frontend assumptions.
- Follow the existing project conventions.
- Use strict TypeScript.
- Avoid unnecessary abstractions.
- Ensure all routes are functional.
- Do not leave placeholder pages for core features.
- Keep components modular and reusable.
- Do not sacrifice usability for visual complexity.

## 11. Design Skills and Agent Instructions

Before implementation, identify and use the following available skills where applicable.

### Required Skills

1. **UI/UX Pro Max**
   - Use for design system decisions, visual hierarchy, typography, color selection, layout composition and component consistency.
   - Establish a coherent design language before implementing individual pages.

2. **Frontend Design**
   - Use for building polished, production-quality interfaces.
   - Prioritize strong visual composition, intentional spacing, sophisticated layouts and professional UI details.
   - Avoid generic AI-generated dashboard aesthetics.

3. **Taste**
   - Use for visual refinement and design judgment.
   - Evaluate typography, whitespace, alignment, contrast, density and overall visual balance.
   - Ensure the interface feels deliberately designed rather than assembled from default component-library styles.

4. **Responsive Design**
   - Apply throughout implementation.
   - Ensure the application works across desktop, tablet and mobile.
   - Pay particular attention to the three-panel code review workspace on smaller screens.

5. **Accessibility**
   - Apply WCAG accessibility principles.
   - Ensure keyboard accessibility, semantic markup, appropriate contrast, focus states and accessible interactive components.

### Skill Usage Rules

- First inspect which skills are actually installed and available.
- Read the relevant skill instructions before using them.
- Do not assume a skill exists simply because it is mentioned in this prompt.
- If a requested skill is unavailable, use the closest available alternative.
- Combine design skills with implementation skills rather than treating design as a separate afterthought.
- Do not blindly follow generated design recommendations. Apply judgment based on CodeSense's actual product requirements.

### Design Quality Gate

Before considering a page complete, evaluate:

- Does it look like a premium developer tool?
- Is the visual hierarchy immediately understandable?
- Are spacing and alignment consistent?
- Are colors used intentionally?
- Does the page avoid unnecessary visual clutter?
- Are interactions clear and functional?
- Does the design remain usable at different screen sizes?
- Does it maintain consistency with the rest of CodeSense?

Do not move to the next major implementation phase until the current phase meets these standards.

## Final Objective

Deliver a polished, cohesive, production-quality CodeSense frontend that feels like a serious developer product.

The review workspace should be the centerpiece of the experience.

Prioritize visual consistency, excellent information hierarchy, intuitive workflows, and a genuinely useful code review experience.