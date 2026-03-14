# Testing Specification: Order 8

**Order**: 8 (UI Foundation)  
**Tasks Covered**: task28-order8, task29-order8, task30-order8, task31-order8  
**Prerequisites**: Order 0-7 complete

---

## Overview

Order 8 implements the foundational UI components: layout shell, navigation, chat interface, and form components. Testing verifies components render correctly and are responsive.

---

## Functional Requirements

### FR-001: Layout Components

| ID | Requirement |
|----|-------------|
| FR-001.1 | PageContainer provides responsive max-width |
| FR-001.2 | PageHeader displays title and back button |
| FR-001.3 | LoadingPage shows spinner |
| FR-001.4 | EmptyState displays message and action |
| FR-001.5 | Section groups content |

### FR-002: Navigation

| ID | Requirement |
|----|-------------|
| FR-002.1 | Mobile nav shows 4 items |
| FR-002.2 | Active state shows engine color |
| FR-002.3 | Desktop nav/sidebar works |
| FR-002.4 | Engine badge displays correctly |

### FR-003: Chat Interface

| ID | Requirement |
|----|-------------|
| FR-003.1 | Messages display correctly |
| FR-003.2 | Streaming shows cursor |
| FR-003.3 | Auto-scroll works |
| FR-003.4 | Clear button clears chat |
| FR-003.5 | Input submits on Enter |

### FR-004: Form Components

| ID | Requirement |
|----|-------------|
| FR-004.1 | FormWrapper handles loading |
| FR-004.2 | NumberInput has +/- controls |
| FR-004.3 | FileUpload drag-and-drop works |
| FR-004.4 | SelectField renders options |

---

## Non-Functional Requirements

### NFR-001: Responsive Design

| ID | Requirement |
|----|-------------|
| NFR-001.1 | Mobile nav at <768px |
| NFR-001.2 | Desktop nav at >=768px |
| NFR-001.3 | Touch targets >= 48px |

### NFR-002: Accessibility

| ID | Requirement |
|----|-------------|
| NFR-002.1 | ARIA labels on nav |
| NFR-002.2 | Focus visible on inputs |
| NFR-002.3 | Screen reader support |

---

## Test Cases

### TC-001: Layout Components

```tsx
// Create test page: app/test-layout/page.tsx
import { 
  PageContainer, 
  PageHeader, 
  Section, 
  EmptyState, 
  LoadingPage 
} from '@/components/layout';
import { BookOpen } from 'lucide-react';

export default function TestLayout() {
  return (
    <PageContainer>
      <PageHeader 
        title="Test Page" 
        description="Testing layout components"
        backHref="/"
      />
      
      <Section title="Section Title">
        <p>Section content here</p>
      </Section>
      
      <Section title="Empty State Example">
        <EmptyState
          icon={BookOpen}
          title="No items"
          description="Add your first item"
          action={{ label: 'Add Item', onClick: () => alert('clicked') }}
        />
      </Section>
    </PageContainer>
  );
}

// Test: Visit /test-layout
// Verify: All sections render correctly
```

### TC-002: Mobile Navigation

```tsx
// Test in browser with mobile viewport (375px)
// 1. Open Chrome DevTools
// 2. Toggle device toolbar
// 3. Set viewport to 375x667 (iPhone SE)

// Verify:
// - Bottom nav visible
// - 4 items: Home, Mind, Money, Body
// - Icons + labels visible
// - Active state shows color
// - Tap each item to navigate
```

### TC-003: Chat Interface

```tsx
// Create test page: app/test-chat/page.tsx
'use client';

import { ChatInterface } from '@/components/chat';

export default function TestChat() {
  return (
    <div className="h-[600px] border rounded-lg overflow-hidden">
      <ChatInterface
        engine="cognitive"
        placeholder="Test chat..."
        welcomeMessage="This is a test chat interface"
      />
    </div>
  );
}

// Test:
// 1. Type a message
// 2. Press Enter to send
// 3. Watch streaming response
// 4. Verify auto-scroll
// 5. Click Clear button
// 6. Verify messages cleared
```

### TC-004: Number Input

```tsx
// Create test page: app/test-forms/page.tsx
'use client';

import { useState } from 'react';
import { NumberInput, FileUpload, SelectField, FormWrapper } from '@/components/forms';

export default function TestForms() {
  const [value, setValue] = useState(100);
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState('');

  return (
    <div className="p-8 max-w-md space-y-8">
      <NumberInput
        label="Test Number"
        value={value}
        onChange={setValue}
        min={0}
        max={200}
        step={5}
        unit="lbs"
      />
      
      <FileUpload
        label="Test File"
        value={file}
        onChange={setFile}
        accept=".txt,.pdf"
        maxSize={5}
      />
      
      <SelectField
        label="Category"
        value={category}
        onChange={setCategory}
        options={[
          { value: 'a', label: 'Option A' },
          { value: 'b', label: 'Option B' },
        ]}
      />
    </div>
  );
}

// Test:
// 1. Click + and - buttons on NumberInput
// 2. Verify min/max respected
// 3. Drag a file to FileUpload
// 4. Verify file name displayed
// 5. Click X to remove file
// 6. Open SelectField
// 7. Select an option
```

### TC-005: Responsive Navigation

```typescript
// Manual test at different viewport widths

// At 375px (mobile):
// - Bottom nav visible
// - Header nav hidden (except logo and logout)
// - Sidebar hidden

// At 768px (tablet):
// - Bottom nav hidden
// - Header nav visible
// - Sidebar optional

// At 1024px (desktop):
// - Bottom nav hidden
// - Full header nav
// - Sidebar visible (if using)
```

### TC-006: Chat Streaming

```typescript
// Test streaming behavior
// 1. Send a message that requires a long response
// 2. Observe:
//    - Typing cursor appears
//    - Text streams in incrementally
//    - Stop button appears
// 3. Click Stop button
// 4. Verify streaming stops
```

### TC-007: File Upload Validation

```typescript
// Test file size validation
// 1. Set maxSize={1} (1MB)
// 2. Try to upload a file > 1MB
// 3. Verify error message appears
// 4. Upload a file < 1MB
// 5. Verify file accepted
```

---

## Component Inventory

| Component | Location | Purpose |
|-----------|----------|---------|
| PageContainer | layout/ | Max-width container |
| PageHeader | layout/ | Page title + back |
| LoadingPage | layout/ | Loading spinner |
| EmptyState | layout/ | Empty state pattern |
| Section | layout/ | Content section |
| MobileNav | layout/ | Bottom navigation |
| Sidebar | layout/ | Desktop sidebar |
| Breadcrumb | layout/ | Breadcrumb nav |
| EngineBadge | ui/ | Engine badge |
| ChatInterface | chat/ | Full chat UI |
| ChatInput | chat/ | Chat input field |
| Message | chat/ | Chat message |
| FormWrapper | forms/ | Form container |
| FormField | forms/ | Field with label |
| NumberInput | forms/ | Number +/- |
| FileUpload | forms/ | File drag/drop |
| SelectField | forms/ | Select dropdown |

---

## Acceptance Criteria Checklist

### Task 28: Layout Shell
- [ ] PageContainer responsive
- [ ] PageHeader with back button
- [ ] LoadingPage shows spinner
- [ ] EmptyState with action
- [ ] Section groups content

### Task 29: Navigation
- [ ] Mobile nav 4 items
- [ ] Active state colors
- [ ] Desktop nav works
- [ ] Engine badge colors
- [ ] Safe area padding

### Task 30: Chat Interface
- [ ] Messages display
- [ ] Streaming cursor
- [ ] Auto-scroll
- [ ] Enter to submit
- [ ] Clear button works

### Task 31: Form Components
- [ ] FormWrapper loading
- [ ] NumberInput +/-
- [ ] FileUpload drag-drop
- [ ] File size validation
- [ ] SelectField works

---

## Order Completion Criteria

**Order 8 is COMPLETE when:**

1. All acceptance criteria checked
2. Components render without errors
3. Responsive at all viewports
4. Chat streaming works
5. All exports available

---

## Cleanup

```bash
# Remove test pages
rm -rf app/test-layout
rm -rf app/test-chat
rm -rf app/test-forms
```

---

## Dependencies for Next Order

Order 9 (Engine UI Pages) depends on:

1. ✓ Layout components (task28-order8)
2. ✓ Navigation (task29-order8)
3. ✓ Chat interface (task30-order8)
4. ✓ Form components (task31-order8)
5. ✓ API routes (Order 7)
