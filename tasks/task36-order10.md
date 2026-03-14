# Task 36: Basic PWA Manifest

**Order**: 10 (PWA & Notifications)  
**Parallel With**: task37-order10, task38-order10  
**Dependencies**: Order 9 complete  
**Estimated Complexity**: Low

---

## Objective

Create a minimal PWA manifest that allows the app to be installed on mobile devices.

---

## Implementation

### Step 1: Create manifest.json

Create `public/manifest.json`:

```json
{
  "name": "Novalo",
  "short_name": "Novalo",
  "description": "Personal Cognitive & Life Operating System",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#09090b",
  "theme_color": "#09090b",
  "icons": [
    {
      "src": "/icon-192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "/icon-512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
```

### Step 2: Create placeholder icons

Create two placeholder icons in `public/`:
- `icon-192.png` (192x192)
- `icon-512.png` (512x512)

Use any icon generator or create simple placeholders. These can be replaced with designed icons later.

### Step 3: Link manifest in layout

Update `app/layout.tsx` metadata:

```typescript
export const metadata: Metadata = {
  title: 'Novalo',
  description: 'Personal Cognitive & Life Operating System',
  manifest: '/manifest.json',
  themeColor: '#09090b',
  viewport: 'width=device-width, initial-scale=1, maximum-scale=1',
};
```

---

## Output Files

| File | Purpose |
|------|---------|
| `public/manifest.json` | PWA manifest |
| `public/icon-192.png` | App icon (small) |
| `public/icon-512.png` | App icon (large) |

---

## Acceptance Criteria

- [ ] manifest.json is valid JSON
- [ ] Icons exist and are referenced
- [ ] App installable on Chrome Android
- [ ] Metadata linked in layout

---

## Notes

- Keep it simple - 10 lines of JSON
- Icons can be placeholders initially
- Add more icon sizes later if needed
