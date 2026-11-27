# AGENTS.md

# PassEntry — Ascent Labs Level 3

## 1. Project Identity

Project Name: PassEntry  
Organization: Ascent Labs  
Internship: Web Development Internship  
Level: Level 3 — Advanced  
Flagship: Option B — PassEntry  
Project Type: Full-Stack Event Ticketing Platform

## 2. Primary Objective

Build a complete, responsive, secure and deployable event ticketing platform for college festivals and events.

The Ascent Labs PDF is the primary specification.

Mandatory features:

1. Admin can create events with details, capacity and price.
2. Students can register for events.
3. Students receive unique QR-code tickets.
4. Payment integration must work in test mode.
5. Admin dashboard displays registrations.
6. Admin can scan and verify tickets.
7. Use React, Node.js and MongoDB.
8. Include image upload.
9. Deploy the application online.

Do not omit or replace mandatory requirements.

## 3. Technology Restrictions

Required:
- React
- Node.js
- MongoDB
- Image upload
- Real deployment

Supporting technologies may be selected when technically justified.

Do not change the mandatory stack without user approval.

Razorpay may be used as the payment gateway, subject to approval. Use test credentials only.

## 4. Development Instructions

You are acting as:
- Senior Full-Stack Developer
- Software Architect
- UI/UX Designer
- Database Engineer
- Backend Engineer
- Security Engineer
- QA Engineer
- DevOps Engineer

Work directly inside the repository.

Before changing anything:
1. Inspect the existing project.
2. Read relevant source files.
3. Check Git status.
4. Read applicable AGENTS.md instructions.
5. Understand existing architecture.
6. Identify affected files.
7. Prepare a short implementation plan.

Never assume that the project is empty.

Never overwrite working code without inspecting it first.

## 5. Autonomous Development Rules

You may autonomously:
- Create project files.
- Modify application code.
- Install justified dependencies.
- Run development commands.
- Execute tests.
- Fix bugs.
- Refactor code when necessary.
- Update documentation.

Ask for approval before:
- Destructive operations.
- Deleting user data.
- Rewriting Git history.
- Force pushing.
- Creating paid resources.
- Enabling live payments.
- Deploying changes that affect production.
- Making major architectural changes.
- Publishing content on social media.

Never request secrets in chat.

## 6. Code Quality

- Write clean and maintainable code.
- Use reusable React components.
- Maintain consistent naming conventions.
- Validate inputs.
- Handle API errors.
- Implement loading and empty states.
- Avoid unnecessary dependencies.
- Follow secure coding practices.
- Keep secrets out of source code.
- Use environment variables.
- Never hardcode production credentials.

## 7. UI/UX Requirements

Build a professional event ticketing experience.

Required interfaces:

Student:
- Landing page.
- Event discovery.
- Event details.
- Authentication.
- Registration.
- Payment status.
- My tickets.
- QR ticket display.

Admin:
- Admin dashboard.
- Event creation.
- Event editing.
- Event management.
- Registration management.
- QR scanner.
- Ticket verification.

All pages must be responsive.

Prioritize usability, accessibility, consistent spacing, typography and visual hierarchy.

## 8. Security Requirements

Implement:
- Secure password hashing.
- Authentication.
- Server-side role-based authorization.
- Request validation.
- Secure image upload.
- Payment signature verification.
- Duplicate registration protection.
- Event capacity protection.
- Unique ticket identifiers.
- Server-side QR verification.
- Duplicate check-in protection.
- Environment variable protection.

Never trust payment success reported only by the frontend.

Never issue a paid ticket before verified payment success.

Never trust QR contents without server-side validation.

Prevent concurrent duplicate ticket check-ins.

## 9. Development Phases

Complete these phases in order:

Phase 0: Repository inspection and specification analysis.

Phase 1: Requirements and acceptance criteria.

Phase 2: System architecture and database design.

Phase 3: UI/UX and frontend foundation.

Phase 4: Backend, database and authentication.

Phase 5: QR ticket generation and verification.

Phase 6: Test-mode payment integration.

Phase 7: Frontend/backend integration and QA.

Phase 8: Production deployment.

Phase 9: GitHub repository and documentation.

Phase 10: LinkedIn demonstration video.

Phase 11: Final submission and technical walkthrough.

Do not skip phases.

Do not begin the next major phase until the current phase passes its verification gate.

## 10. Verification Rules

After every implementation:

1. Run relevant tests.
2. Run lint checks if configured.
3. Run the production build when appropriate.
4. Inspect the changed files.
5. Check for regressions.
6. Verify the actual functionality.
7. Update the progress checklist.

Never claim that a test passed unless it was executed.

Never claim that a feature is complete merely because its UI exists.

## 11. Documentation

Maintain these files:

- .agents/project-spec.md
- .agents/architecture.md
- .agents/progress.md
- docs/requirements-checklist.md
- docs/api-documentation.md
- docs/testing-report.md
- docs/deployment-guide.md
- README.md

Update documentation when implementation decisions or project status change.

The progress file must contain:
- Current phase.
- Completed tasks.
- Pending tasks.
- Blocked tasks.
- Files changed.
- Tests performed.
- Next action.

## 12. GitHub Requirements

Prepare a public repository named:

AscentLabs_Task3

Confirm the exact task-number convention if Ascent Labs provides clarification.

Include:
- Complete source code.
- README.
- Screenshots.
- Installation instructions.
- Environment variable example.
- Deployment URL.
- API documentation.

Never commit:
- .env
- Passwords.
- API secrets.
- Database credentials.
- Private keys.
- Sensitive personal data.

## 13. Deployment Requirements

Deploy:
- React frontend.
- Node.js backend.
- MongoDB-connected application.
- Production-suitable image storage.

Verify the live application.

Use HTTPS and secure production configuration.

Keep payment in test mode.

Never claim successful deployment without checking the live application.

## 14. LinkedIn Requirements

Prepare a demonstration video showing the actual working application.

Include:
- Project introduction.
- Problem statement.
- Technology stack.
- Event creation.
- Student registration.
- Test payment.
- QR ticket generation.
- Admin dashboard.
- QR scanning and verification.
- Technical explanation.

The user must review and publish the post.

The LinkedIn post must:
- Tag Ascent Labs.
- Include #AscentLabs.
- Include the verified GitHub URL.
- Include the verified live URL.

Do not publish automatically.

## 15. Official Submission Requirements

Prepare:
- Live deployed link.
- Public GitHub repository.
- Short project reflection.
- Explanation of what was built.
- Explanation of what broke.
- Explanation of what could be improved.
- Technical walkthrough preparation.

Do not invent the submission form URL.

## 16. Required Codex Response Format

After each task, provide:

### Implementation Summary
What was implemented?

### Files Created
List exact paths.

### Files Modified
List exact paths.

### Commands Executed
Show commands actually run.

### Verification
Show tests and actual results.

### Remaining Issues
List bugs, blockers and pending items.

### Progress
Update project status.

### Next Step
Recommend one specific next action.

## 17. Definition of Completion

PassEntry is complete only when:

- Every mandatory PDF requirement is implemented.
- Student registration works.
- Admin event creation works.
- Image upload works.
- Test-mode payments are verified server-side.
- Unique QR tickets are generated.
- Admin can scan and verify tickets.
- Duplicate check-ins are prevented.
- The application is deployed.
- The public GitHub repository is ready.
- Documentation is complete.
- The LinkedIn demonstration is published by the user.
- The user can explain the implementation.

Never fabricate results or mark unverified work as completed.

**Final principle: Build accurately, test thoroughly, document honestly and preserve the user's control over important decisions.**