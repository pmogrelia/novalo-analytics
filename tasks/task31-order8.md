# Task 31: Common Form Components

**Order**: 8 (UI Foundation)  
**Parallel With**: task28-order8, task29-order8, task30-order8  
**Dependencies**: Order 7 complete (API routes)  
**Estimated Complexity**: Low

---

## Objective

Create reusable form components that will be used across all three engines for data entry: goal forms, log forms, thesis forms, etc.

---

## Requirements

### Functional Requirements

1. Form wrapper with loading states
2. Number input with increment/decrement
3. Date picker integration
4. Select with custom options
5. File upload component

### Non-Functional Requirements

1. Consistent styling with shadcn
2. Form validation support
3. Mobile-friendly inputs

---

## Implementation

### Step 1: Create Form Wrapper

Create `components/forms/FormWrapper.tsx`:

```tsx
// components/forms/FormWrapper.tsx
'use client';

import { FormEvent, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

type FormWrapperProps = {
  children: ReactNode;
  onSubmit: (e: FormEvent) => void | Promise<void>;
  isLoading?: boolean;
  submitLabel?: string;
  cancelLabel?: string;
  onCancel?: () => void;
  className?: string;
};

export function FormWrapper({
  children,
  onSubmit,
  isLoading,
  submitLabel = 'Save',
  cancelLabel = 'Cancel',
  onCancel,
  className,
}: FormWrapperProps) {
  return (
    <form onSubmit={onSubmit} className={cn('space-y-4', className)}>
      {children}
      
      <div className="flex gap-2 pt-4">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isLoading}
          >
            {cancelLabel}
          </Button>
        )}
        <Button type="submit" disabled={isLoading} className="flex-1">
          {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
```

### Step 2: Create Number Input

Create `components/forms/NumberInput.tsx`:

```tsx
// components/forms/NumberInput.tsx
'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

type NumberInputProps = {
  label?: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  className?: string;
  disabled?: boolean;
};

export function NumberInput({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  className,
  disabled,
}: NumberInputProps) {
  const handleIncrement = () => {
    const newValue = value + step;
    if (max === undefined || newValue <= max) {
      onChange(newValue);
    }
  };

  const handleDecrement = () => {
    const newValue = value - step;
    if (min === undefined || newValue >= min) {
      onChange(newValue);
    }
  };

  return (
    <div className={cn('space-y-2', className)}>
      {label && <Label>{label}</Label>}
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={handleDecrement}
          disabled={disabled || (min !== undefined && value <= min)}
        >
          <Minus className="h-4 w-4" />
        </Button>
        
        <div className="flex-1 relative">
          <Input
            type="number"
            value={value}
            onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
            min={min}
            max={max}
            step={step}
            disabled={disabled}
            className="text-center pr-12"
          />
          {unit && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
              {unit}
            </span>
          )}
        </div>
        
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={handleIncrement}
          disabled={disabled || (max !== undefined && value >= max)}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
```

### Step 3: Create File Upload Component

Create `components/forms/FileUpload.tsx`:

```tsx
// components/forms/FileUpload.tsx
'use client';

import { useRef, useState, DragEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Upload, File, X } from 'lucide-react';
import { cn } from '@/lib/utils';

type FileUploadProps = {
  label?: string;
  accept?: string;
  value?: File | null;
  onChange: (file: File | null) => void;
  className?: string;
  maxSize?: number; // in MB
};

export function FileUpload({
  label,
  accept = '.txt,.pdf,.epub',
  value,
  onChange,
  className,
  maxSize = 10,
}: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = (file: File) => {
    setError(null);
    
    // Check size
    if (file.size > maxSize * 1024 * 1024) {
      setError(`File size must be less than ${maxSize}MB`);
      return;
    }
    
    onChange(file);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const file = e.dataTransfer.files[0];
    if (file) {
      handleFile(file);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  return (
    <div className={cn('space-y-2', className)}>
      {label && <Label>{label}</Label>}
      
      {value ? (
        <div className="flex items-center gap-2 p-3 border rounded-lg">
          <File className="h-5 w-5 text-muted-foreground" />
          <span className="flex-1 text-sm truncate">{value.name}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onChange(null)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <div
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={cn(
            'flex flex-col items-center justify-center gap-2',
            'p-8 border-2 border-dashed rounded-lg cursor-pointer',
            'transition-colors hover:border-primary/50',
            isDragging && 'border-primary bg-primary/5'
          )}
        >
          <Upload className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground text-center">
            Drop a file here or click to upload
          </p>
          <p className="text-xs text-muted-foreground">
            {accept.split(',').join(', ')} up to {maxSize}MB
          </p>
        </div>
      )}
      
      {error && (
        <p className="text-sm text-destructive">{error}</p>
      )}
      
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleChange}
        className="hidden"
      />
    </div>
  );
}
```

### Step 4: Create Form Field Component

Create `components/forms/FormField.tsx`:

```tsx
// components/forms/FormField.tsx
import { ReactNode } from 'react';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

type FormFieldProps = {
  label?: string;
  error?: string;
  required?: boolean;
  description?: string;
  children: ReactNode;
  className?: string;
};

export function FormField({
  label,
  error,
  required,
  description,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn('space-y-2', className)}>
      {label && (
        <Label>
          {label}
          {required && <span className="text-destructive ml-1">*</span>}
        </Label>
      )}
      {children}
      {description && !error && (
        <p className="text-xs text-muted-foreground">{description}</p>
      )}
      {error && (
        <p className="text-xs text-destructive">{error}</p>
      )}
    </div>
  );
}
```

### Step 5: Create Select Component Enhancement

Create `components/forms/SelectField.tsx`:

```tsx
// components/forms/SelectField.tsx
'use client';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

type Option = {
  value: string;
  label: string;
};

type SelectFieldProps = {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
};

export function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder = 'Select...',
  required,
  disabled,
  className,
}: SelectFieldProps) {
  return (
    <div className={cn('space-y-2', className)}>
      {label && (
        <Label>
          {label}
          {required && <span className="text-destructive ml-1">*</span>}
        </Label>
      )}
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
```

### Step 6: Create Forms Index Export

Create `components/forms/index.ts`:

```typescript
// components/forms/index.ts
export { FormWrapper } from './FormWrapper';
export { FormField } from './FormField';
export { NumberInput } from './NumberInput';
export { FileUpload } from './FileUpload';
export { SelectField } from './SelectField';
```

---

## Output Files

| File | Purpose |
|------|---------|
| `components/forms/FormWrapper.tsx` | Form with submit handling |
| `components/forms/FormField.tsx` | Field with label/error |
| `components/forms/NumberInput.tsx` | Number with +/- buttons |
| `components/forms/FileUpload.tsx` | Drag-and-drop upload |
| `components/forms/SelectField.tsx` | Select with label |
| `components/forms/index.ts` | Barrel export |

---

## Usage Example

```tsx
import { FormWrapper, FormField, NumberInput, SelectField, FileUpload } from '@/components/forms';
import { Input } from '@/components/ui/input';

export function GoalForm() {
  return (
    <FormWrapper onSubmit={handleSubmit} isLoading={loading}>
      <FormField label="Category" required>
        <SelectField
          value={category}
          onChange={setCategory}
          options={[
            { value: 'weight', label: 'Weight' },
            { value: 'strength', label: 'Strength' },
          ]}
        />
      </FormField>
      
      <NumberInput
        label="Target Value"
        value={target}
        onChange={setTarget}
        min={0}
        step={5}
        unit="lbs"
      />
      
      <FileUpload
        label="Book File"
        value={file}
        onChange={setFile}
        accept=".pdf,.txt"
      />
    </FormWrapper>
  );
}
```

---

## Acceptance Criteria

- [ ] FormWrapper handles submit and loading
- [ ] FormField shows label, error, description
- [ ] NumberInput has +/- buttons that work
- [ ] FileUpload supports drag and drop
- [ ] FileUpload validates file size
- [ ] SelectField integrates with shadcn
- [ ] All components mobile-friendly
