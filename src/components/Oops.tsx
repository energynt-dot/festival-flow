import { Component, type ReactNode } from 'react';

/** Shown in place of a blank page when something breaks. What you saved is kept elsewhere and stays. */
export class Oops extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main role="alert" className="mx-auto max-w-md space-y-4 p-6 pt-16">
        <h1 className="text-3xl">Something went wrong</h1>
        <p className="text-lg">Your picks, pins and bookings are still saved on this phone.</p>
        <button className="btn btn-main w-full" onClick={() => location.reload()}>Open the app again</button>
        <p className="text-soft">If this keeps happening, update your phone’s browser when you have internet.</p>
      </main>
    );
  }
}
