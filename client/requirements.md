## Packages
recharts | Dashboard analytics and charts
framer-motion | Smooth animations and page transitions
date-fns | Date formatting for invoices and sales data
clsx | Class name utility (often needed with tailwind-merge)
tailwind-merge | Class merging utility

## Notes
- Tailwind Config: Ensure font-display and font-body are extended in tailwind.config.ts if used (I will use CSS variables directly to be safe).
- Auth: Uses Replit Auth via `@/hooks/use-auth`.
- API: Uses `@shared/routes` for type-safe fetching.
