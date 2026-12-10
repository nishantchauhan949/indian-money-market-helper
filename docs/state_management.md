# State Management

The frontend heavily utilizes a custom hook `useDualSyncState` to manage highly persistent UI states.

## Dual-Sync Strategy

Money Market Helper employs a hybrid state persistence strategy:

1. **URL Search Parameters**: Allows deep-linking, sharing, and bookmarking.
2. **LocalStorage**: Acts as a fallback session persistence layer so that if a user navigates away and returns to a base route (e.g., `/screener`), their previous configuration is restored.

### `useDualSyncState`

This custom hook mirrors the API of React's `useState` but transparently synchronizes the state backward and forward across the URL and LocalStorage.

**Key Features:**

- **URL Priority**: If a URL parameter is present, it explicitly overrides the LocalStorage value.
- **Bi-directional Sync**: State modifications automatically push updates to both the URL SearchParams (via `react-router-dom`'s `useSearchParams`) and LocalStorage.
- **Infinite-Loop Protection**: Because `setSearchParams` triggers re-renders, the hook uses `useRef` to stabilize serialize/deserialize dependencies and performs deep-equality checks against current search params before updating the URL.

### Usage Example

```typescript
// Persists the "lumpsum" input to ?lumpsum=500000 and localStorage['mmh_state_lumpsum']
const [lumpSum, setLumpSum] = useDualSyncState<number>(
  "lumpsum", // Key (URL param & local storage suffix)
  100000, // Default value
  String, // Serialize to string for URL
  Number, // Deserialize from string
);
```

## Global Context Events

To ensure changes in one component instantly reflect in another without heavy React Context re-rendering, specific global states use custom DOM `EventTarget` listeners (e.g., `useSelectedAssets.ts` and `useActiveWatchlist.ts`).

- `window.addEventListener('storage')`: Ensures multiple tabs running the application stay synced.
- `selectedAssetsEvent.dispatchEvent()`: Triggers instant localized re-renders across the current page when asset selections change.

## Screener State Isolation

All screener pages (`Screener.tsx`, `StockScreener.tsx`, `IndexScreener.tsx`, `ETFScreener.tsx`) use the shared `BaseScreenerView` component, passing a unique `statePrefix` prop (`mf_screener`, `stock_screener`, `index_screener`, `etf_screener`).

This isolates each screener's search, filter parameters, and pagination state in both URL SearchParams and LocalStorage without key collisions.
