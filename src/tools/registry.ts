import type { ComponentType } from 'react';

export interface ToolDefinition {
  id: string;
  slug: string;
  name: string;
  nepaliName?: string;
  description: string;
  badge: string;
  status: 'live' | 'coming-soon';
  component?: ComponentType<{ onBack: () => void }>;
}

/**
 * Add new tools here as prabeshadhikari.web grows.
 */
export function createToolRegistry(
  DearSarkarApp: ComponentType<{ onBack: () => void }>
): ToolDefinition[] {
  return [
    {
      id: 'dear-sarkar',
      slug: 'dear-sarkar',
      name: 'Dear Sarkar',
      nepaliName: 'नेपाल सरकार · सडक खाल्डो बिल',
      description:
        'Turn every road pothole jolt into an itemized NPR bump bill with GPS proof for Nepal road authorities.',
      badge: 'Civic · Nepal',
      status: 'live',
      component: DearSarkarApp,
    },
  ];
}
