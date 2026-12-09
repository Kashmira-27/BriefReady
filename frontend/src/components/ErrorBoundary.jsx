import React, { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="page">
          <header className="header">
            <h1>BriefReady</h1>
          </header>
          <p className="error" role="alert">Something went wrong. Please reload the page.</p>
        </div>
      );
    }
    return this.props.children;
  }
}
