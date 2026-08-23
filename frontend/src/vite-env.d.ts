/// <reference types="vite/client" />

// Clerk types for window object
interface Window {
  Clerk?: {
    session?: {
      getToken: () => Promise<string>;
    };
  };
}
