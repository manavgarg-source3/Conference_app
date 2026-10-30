# IIIC 2027 – Conference Management Platform

## Project Description

A scalable conference management and engagement platform, initially being developed for IGNOU Innovation Information Conclave 2027 (IIIC 2027), scheduled for 12–14 January 2027. The architecture is intended to support multiple conferences, organisations and simultaneous events over time.

## Applications

- **Participant and Admin Mobile Application** — one React Native CLI application with role-based access to participant and administration experiences.
- **Admin Web Dashboard** — web-based conference administration.
- **Express Backend** — the central API and real-time communication service used by the applications.

## Technology Stack

- Mobile: React Native CLI with TypeScript
- Admin Web: Next.js with TypeScript
- Backend: Node.js, Express.js and TypeScript
- Database: PostgreSQL
- ORM: Prisma
- Real-time communication: Socket.IO
- Offline mobile database: SQLite
- Package manager: npm
- Version control: Git

## Project Architecture

This repository is organized as a monorepo. `apps/` will contain the mobile app, admin web dashboard and backend. `packages/` will hold shared contracts, validation and permission definitions used across applications where appropriate. `docs/` is for technical documentation, and `infrastructure/` is for future environment and deployment configuration. Individual applications and shared packages will be scaffolded in later steps.

## Development Philosophy

- Implement incrementally, validating each foundation before expanding it.
- Design for multiple conferences and organisations from the start.
- Provide an offline-first experience in the mobile application.
- Keep application services connected through a centralised backend.
- Apply role-based access control to administrative and participant capabilities.
# Conference_app
