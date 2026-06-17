# AGENTS.md - Programador Académico Frontend

## Project Overview

React + Vite + TypeScript frontend for an academic scheduling system. Connects to a Python FastAPI backend at `http://localhost:8000`.

## Build Commands

```bash
# Working directory: app/
cd app

# Development server (runs on port 3000)
npm run dev

# Production build
npm run build

# Preview production build
npm run preview

# No linting or testing framework is currently configured
```

**Important**: Backend must be running at `localhost:8000` for API calls to work.

## Project Structure

```
app/
├── src/
│   ├── components/      # Reusable UI components
│   ├── contexts/        # React Context providers (AuthContext)
│   ├── pages/           # Page components organized by feature
│   │   ├── auth/        # Login, password setup pages
│   │   └── dashboard/   # Dashboard and main views
│   ├── services/        # API client (api.ts with axios)
│   ├── App.tsx          # Main app with routing
│   └── main.tsx         # Entry point
├── index.html
├── vite.config.ts       # Vite config with proxy to backend
├── tailwind.config.js   # Custom theme colors and typography
└── package.json
```

## Code Style Guidelines

### Imports

```typescript
// Order: React → third-party → relative paths
import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
```

### Components

```typescript
// Use function components with explicit TypeScript types
// PascalCase for component names, camelCase for props/interfaces
interface SidebarProps {
  isDrawerOpen: boolean;
  onDrawerToggle: (isOpen: boolean) => void;
  profile: { username: string; email: string; };
}

const Sidebar: React.FC<SidebarProps> = ({ isDrawerOpen, onDrawerToggle, profile }) => {
  // ...
};

export default Sidebar;
```

### State Management

```typescript
// Prefer useState with explicit types
const [loading, setLoading] = useState<boolean>(true);
const [error, setError] = useState<string | null>(null);

// Use useEffect with cleanup for async operations
useEffect(() => {
  let alive = true;
  const fetchData = async () => {
    try {
      const response = await api.get('/endpoint/');
      if (alive) setData(response.data);
    } catch (err) {
      if (alive) setError('Error message');
    } finally {
      if (alive) setLoading(false);
    }
  };
  fetchData();
  return () => { alive = false; };
}, []);
```

### Error Handling

```typescript
// Use try/catch with typed errors
try {
  const { data } = await api.post('/auth/login', credentials);
  // Process response
} catch (error) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.detail || error.message;
    throw new Error(message);
  }
  throw error;
}

// For user-facing errors, set state instead of throwing
} catch (err: any) {
  setError(err.message || 'Default error message');
}
```

### API Patterns

```typescript
// api.ts uses axios interceptors for auth headers
// Always use the api instance, not raw axios
import api from '../services/api';

// Example API call with response type
const response = await api.get<ApiListResponse<T>>('/endpoint/');

// Handle various response formats
type ApiListResponse<T> = T[] | { results?: T[]; items?: T[]; data?: T[] };
```

### TypeScript Conventions

```typescript
// Use interfaces for object shapes
interface User {
  id: string | number;
  username: string;
  rol: string;
  [key: string]: any;  // For flexible response parsing
}

// Generic helper functions for API responses
function normalizeList<T>(payload: ApiListResponse<T>): T[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.results)) return payload.results;
  // ...
  return [];
}
```

## Tailwind CSS

Use custom theme colors defined in `tailwind.config.js`:

```jsx
// Color palette
primario: '#B70000'    // Primary actions, red
secundario: '#000000'  // Text, headers, black
dorado: '#B59814'      // Accents, gold
blanco: '#FFFFFF'      // Backgrounds, white
gris10: '#E5E7EB'      // Borders, light gray
gris30: '#9E9E9E'      // Secondary text
gris50: '#616161'      // Muted text

// Semantic colors
aceptado: '#28A745'    // Success states
alertaAmarilla: '#FFC107' // Warnings
azul: '#007BFF'        // Info
negado: '#DC3545'      // Errors

// Typography scale
<h2 className="text-title">Title</h2>
<p className="text-body">Body text</p>
<small className="text-small">Small text</small>
```

## Routing

```typescript
// Routes are defined in App.tsx
// Protected routes should use AuthContext
const { user } = useAuth();
if (!user) return <Navigate to="/login" replace />;
```

## File Naming

- Components: `PascalCase.tsx` (e.g., `Sidebar.tsx`)
- Pages: `PascalCase.tsx` in feature folders (e.g., `pages/auth/LoginPage.tsx`)
- Styles: `ComponentName.module.css` for component-scoped styles
- Services: `camelCase.ts` (e.g., `services/api.ts`)

## Common Patterns

### React Router Navigation

```typescript
import { useNavigate } from 'react-router-dom';

const navigate = useNavigate();
navigate('/dashboard', { replace: true });
```

### Conditional Classes

```tsx
<div className={`base-class ${isActive ? 'active' : ''}`} />
<div className={`w-64 ${!isDrawerOpen ? 'overflow-hidden' : ''}`} />
```

### Accessibility

```tsx
<button aria-label="Abrir menú">
<div role="status">{loading ? 'Cargando...' : content}</div>
```
