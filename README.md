# BowTie Studio

A manual BowTie risk assessment editor prototype built with React, TypeScript, Vite and React Flow.

## Requirements
- Node.js 20.19+ or 22.12+
- npm

## Run locally
```bash
npm install
npm run dev
```
Open the local URL printed by Vite (usually http://localhost:5173).

## Build
```bash
npm run build
npm run preview
```

## Current prototype features
- Interactive canvas with draggable nodes
- Add hazard, threat, preventive barrier, top event, mitigative barrier and consequence nodes
- Connect nodes by dragging between connection handles
- Edit selected node title and description
- Delete selected nodes
- Export current diagram as JSON

## Important
This first stage is a frontend prototype. Diagram data is held in browser memory and is not yet persisted to Supabase. The SQL schema is a starting point; apply and test RLS policies before using real or sensitive operational risk data.
