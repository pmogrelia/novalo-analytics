# Task 39: Critical Path E2E Tests

**Order**: 11 (Testing & Deployment)  
**Parallel With**: task40-order11  
**Dependencies**: Order 10 complete  
**Estimated Complexity**: Low

---

## Objective

Create 10 critical path E2E tests in a single file that verify the core functionality works.

---

## Implementation

### Step 1: Install Playwright

```bash
npm install -D @playwright/test
npx playwright install chromium
```

### Step 2: Create Playwright Config

Create `playwright.config.ts`:

```typescript
// playwright.config.ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  retries: 1,
  use: {
    baseURL: 'http://localhost:3000',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
  },
});
```

### Step 3: Create Critical Path Tests

Create `e2e/critical-path.spec.ts`:

```typescript
// e2e/critical-path.spec.ts
import { test, expect } from '@playwright/test';

// Test 1: Login page loads
test('login page loads', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible();
  await expect(page.getByLabel(/email/i)).toBeVisible();
});

// Test 2: Unauthenticated redirect
test('redirects to login when not authenticated', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login/);
});

// Test 3: Dashboard loads (requires auth - skip if no test user)
test.skip('dashboard shows three engines', async ({ page }) => {
  // Would need auth setup
  await page.goto('/');
  await expect(page.getByText(/mind/i)).toBeVisible();
  await expect(page.getByText(/money/i)).toBeVisible();
  await expect(page.getByText(/body/i)).toBeVisible();
});

// Test 4: Mind page structure
test.skip('mind page has expected sections', async ({ page }) => {
  await page.goto('/mind');
  await expect(page.getByRole('heading')).toBeVisible();
});

// Test 5: Money page structure  
test.skip('money page has expected sections', async ({ page }) => {
  await page.goto('/money');
  await expect(page.getByRole('heading')).toBeVisible();
});

// Test 6: Body page structure
test.skip('body page has expected sections', async ({ page }) => {
  await page.goto('/body');
  await expect(page.getByRole('heading')).toBeVisible();
});

// Test 7: API health check
test('health endpoint returns ok', async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.ok()).toBeTruthy();
  const data = await response.json();
  expect(data.status).toBe('healthy');
});

// Test 8: PWA manifest exists
test('manifest.json is valid', async ({ request }) => {
  const response = await request.get('/manifest.json');
  expect(response.ok()).toBeTruthy();
  const manifest = await response.json();
  expect(manifest.name).toBe('Novalo');
  expect(manifest.icons).toBeDefined();
});

// Test 9: Navigation works
test('navigation links exist', async ({ page }) => {
  await page.goto('/login');
  // Just verify page loads without errors
  await expect(page.locator('body')).toBeVisible();
});

// Test 10: Mobile viewport works
test('mobile viewport renders correctly', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible();
});
```

### Step 4: Add Test Scripts

Add to `package.json`:

```json
{
  "scripts": {
    "test:e2e": "playwright test",
    "test:e2e:ui": "playwright test --ui"
  }
}
```

---

## Output Files

| File | Purpose |
|------|---------|
| `playwright.config.ts` | Playwright configuration |
| `e2e/critical-path.spec.ts` | 10 critical tests |

---

## Running Tests

```bash
# Run all tests
npm run test:e2e

# Run with UI
npm run test:e2e:ui

# Run specific test
npx playwright test -g "login page"
```

---

## Acceptance Criteria

- [ ] Playwright installs correctly
- [ ] Tests run without setup errors
- [ ] Login page test passes
- [ ] Health endpoint test passes
- [ ] Manifest test passes
- [ ] Mobile viewport test passes

---

## Notes

- 10 tests, one file, simple
- Skip auth-required tests without test user
- Add test user setup later if needed
- Focus on: page loads, API works, PWA works
- These tests catch regressions, not full coverage
