import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Layers, Plus } from 'lucide-react';
import { DearSarkarApp } from './tools/dear-sarkar/DearSarkarApp';
import { createToolRegistry } from './tools/registry';

function getSlugFromHash(): string {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  return raw;
}

export function App() {
  const tools = useMemo(() => createToolRegistry(DearSarkarApp), []);
  const [slug, setSlug] = useState<string>(() => getSlugFromHash());

  useEffect(() => {
    const onHashChange = () => setSlug(getSlugFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateTo = (nextSlug: string) => {
    window.location.hash = nextSlug ? `#/${nextSlug}` : '#/';
    setSlug(nextSlug);
  };

  const activeTool = tools.find((t) => t.slug === slug && t.component);
  if (activeTool?.component) {
    const ToolComponent = activeTool.component;
    return <ToolComponent onBack={() => navigateTo('')} />;
  }

  return (
    <div className="hub-shell">
      <div className="dhaka-strip" />

      <header className="hub-header">
        <div className="hub-brand">
          <div className="brand-crest" aria-hidden="true">
            <span className="crest-crimson" />
            <span className="crest-navy" />
          </div>
          <div>
            <div className="hub-domain">prabeshadhikari.web</div>
            <div className="hub-subtitle">Personal Web Tools &amp; Civic Apps</div>
          </div>
        </div>
        <span className="hub-pill">
          <Layers size={13} /> {tools.length} Tool
        </span>
      </header>

      <main className="hub-main">
        <section className="hub-hero">
          <h1>Web Tools</h1>
          <p>
            Fast, minimal tools built to run anywhere — Android, iOS, Windows, and macOS.
          </p>
        </section>

        <section className="tool-grid" aria-label="Available tools">
          {tools.map((tool) => (
            <button
              key={tool.id}
              className="tool-card"
              onClick={() => navigateTo(tool.slug)}
            >
              <div className="tool-card-top">
                <span className="tool-badge">{tool.badge}</span>
                <ArrowUpRight size={17} className="tool-arrow" />
              </div>
              <h2 className="tool-name">{tool.name}</h2>
              {tool.nepaliName && <div className="tool-nepali">{tool.nepaliName}</div>}
              <p className="tool-desc">{tool.description}</p>
            </button>
          ))}

          <div className="tool-card placeholder">
            <div className="tool-card-top">
              <span className="tool-badge muted">Next Slot</span>
              <Plus size={17} />
            </div>
            <h2 className="tool-name">More Tools Soon</h2>
            <p className="tool-desc">
              Modular workspace ready — add new tools anytime via{' '}
              <code>src/tools/registry.ts</code>.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
