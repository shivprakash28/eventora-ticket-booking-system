import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../App';

describe('Eventora frontend smoke test', () => {
  it('renders the Eventora brand and hero heading on initial load', () => {
    localStorage.clear();
    render(<App />);
    expect(screen.getAllByText('Eventora').length).toBeGreaterThan(0);
    expect(
      screen.getByText('Your next unforgettable experience starts here.')
    ).toBeInTheDocument();
  });
});
