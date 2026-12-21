import { createContext, useContext } from 'react';

export const AssistantContext = createContext(null);

export function useAssistantContext() {
  const ctx = useContext(AssistantContext);
  if (!ctx) throw new Error('AssistantContext is missing');
  return ctx;
}
