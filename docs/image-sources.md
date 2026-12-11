# Eventora Image Sources & Licensing

## Event Photography
All seeded event banner URLs in `backend/prisma/seed.ts` and authentication/hero imagery use fixed, deterministic **Unsplash** photo URLs licensed under the [Unsplash License](https://unsplash.com/license) (free for commercial and non-commercial use without permission required).

- No random/rotating image endpoints (e.g., `/random`) are used.
- Every image includes descriptive `alt` text tied to the event name and venue.

## Local Category Fallback Artwork
If any external image fails to load (offline environments or CDN hiccups), `<EventImage />` automatically falls back to locally stored, original SVG vector artwork in `frontend/public/images/fallbacks/`:

- `music.svg`
- `technology.svg`
- `sports.svg`
- `theatre.svg`
- `comedy.svg`
- `workshops.svg`
- `conferences.svg`
- `default.svg`

All fallback SVGs were authored specifically for Eventora.
