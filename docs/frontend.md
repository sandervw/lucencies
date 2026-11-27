# Frontend

The running React single-page app in `frontend/src`, built with Vite. Setup and commands are in the root `README.md`.

## Structure

- `App.jsx` wraps the app in the router and `DndContext` and defines the routes. `AuthContainer` protects Stories, Templates, Archive, and the two detail pages. The landing, signup, login, password, and email verification pages are public.
- `components/layout/` holds the Navbar and both sidebars.
- `components/part/` holds the cards, lists, editor view, search bar, and theme toggle.
- `components/overlay/` holds the auth forms and the delete confirmation.
- `components/wrapper/` holds `AuthContainer`, `Draggable`, and `Droppable`.
- `pages/` splits into `protectedPages/` and `publicPages/`.
- `sparse.css` is the only stylesheet. Follow the Laws of Sparse CSS at its top.

Components use context hooks at the top, handle loading and error states, and render with a type class plus `container`.

## State

`context/` holds AuthContext, ElementContext, PageContext, TreelistContext, and AddableContext. Components access them through the custom hooks in `hooks/`. `dragHandlerContext.js` passes a draggable's listeners to nested elements.

## API calls

All backend calls go through the `useAPI` hook: `const { error, isPending, apiCall } = useAPI();`, then `await apiCall('methodName', ...params)`. Methods live in `services/apiService.js`. Templates and storynodes share `fetchElements`, `fetchElement`, `fetchChildren`, `upsertElement`, and `deleteElement`, which take the kind first.

`config/apiClient.js` is an Axios client that uses `VITE_BASEAPIURL`, sends cookies, and returns `response.data`. On a 401 with the error code `InvalidAccessToken` it calls `/auth/refresh`, reloads the user, and retries the request. When the refresh fails it clears the user through a `userUpdated` window event.

## Drag and drop

Drag and drop uses @dnd-kit. A drag starts after the pointer moves 10 pixels.

- `config/dndConfig.js` checks the `trash` droppable before any other, and `handleDragEnd` calls the drop target's function with the dragged element and its source list.
- `hooks/useDropHandler.js` supplies those functions. Dropping a template from the add sidebar creates a storynode tree with `createFromTemplate`. Dropping a new element creates it with `upsertElement`. Dropping on the trash calls `deleteElement`.

## Themes

`ThemeToggle` stores `dark` or `light` in localStorage and sets `data-theme` on `<html>`. Dark is the default. `sparse.css` overrides its variables for each `[data-theme]`.

## Tests

`frontend/tests/` uses Vitest, React Testing Library, user-event, jsdom, and MSW. Guidelines are in `frontend/tests/README.md`.
