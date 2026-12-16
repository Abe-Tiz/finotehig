// src/shared/components/ErrorBoundary.jsx
import { Component } from 'react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, info: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // NEVER console.error(error) directly if error might be a React
    // element / fiber / object with a throwing toString.
    const msg =
      (error && typeof error === 'object' && 'message' in error && error.message) ||
      (typeof error === 'string' ? error : 'Unknown error');

    const stack =
      (error && typeof error === 'object' && 'stack' in error && error.stack) ||
      '';

    // Log primitives only.
    console.error('[ErrorBoundary]', msg);
    if (stack) console.error('[ErrorBoundary] stack:', String(stack));
    if (info && info.componentStack) {
      console.error('[ErrorBoundary] componentStack:', String(info.componentStack));
    }

    this.setState({ error, info });
  }

  handleReset = () => {
    this.setState({ error: null, info: null });
  };

  render() {
    if (this.state.error) {
      return (
        <div className="p-6">
          <div className="card card-body max-w-xl mx-auto space-y-3">
            <h2 className="text-lg font-semibold text-navy-900">
              Something went wrong
            </h2>
            <p className="text-sm text-ink-600">
              {String(
                this.state.error?.message ??
                this.state.error ??
                'Unexpected error'
              )}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="text-brand-700 hover:underline text-sm self-start"
            >
              Try again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;