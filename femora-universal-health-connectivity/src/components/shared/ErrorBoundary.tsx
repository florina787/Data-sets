import { Component, type ReactNode } from "react";

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="glass p-8 max-w-xl">
        <h2 className="font-display text-2xl text-white">This section couldn't load</h2>
        <p className="mt-2 text-mist text-sm">Something went wrong while displaying it. Reloading the page usually fixes this. Other sections are unaffected.</p>
        <button className="btn btn-primary mt-5" onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}
